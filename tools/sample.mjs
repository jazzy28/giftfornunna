import sharp from 'sharp';
import { writeFileSync } from 'fs';

const COLS = 160, ROWS = 200, NPAL = 96;
const REF = '/cursor/stores/bot/refs/the-kiss-reference-2.png';
const FINE_COLS = 120, FINE_ROWS = 60, FINE_Y0 = 18, FINE_X0 = 42;

const M600 = [
  [300,28],[335,27],[370,30],[402,40],[430,56],[455,78],[477,105],
  [496,138],[512,176],[525,220],[534,268],[540,320],[543,355],
  [540,395],[534,435],[525,475],[512,510],[496,542],[477,570],
  [458,595],[438,616],[418,633],[398,646],[375,655],[350,660],[300,662],
  [250,660],[225,655],[202,646],[182,633],[162,616],[142,595],
  [123,570],[104,542],[88,510],[75,475],[66,435],[60,395],
  [57,355],[60,320],[66,268],[75,220],[88,176],[104,138],
  [123,105],[145,78],[170,56],[198,40],[230,30],[265,27]
];
const MG = M600.map(p => [p[0]*COLS/600, p[1]*ROWS/800]);

function pip(x,y,poly) {
  let c=false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++) {
    if ((poly[i][1]>y)!==(poly[j][1]>y) &&
        x<(poly[j][0]-poly[i][0])*(y-poly[i][1])/(poly[j][1]-poly[i][1])+poly[i][0]) c=!c;
  }
  return c;
}

function medianCut(pixels, n) {
  let bk = [pixels.slice()];
  while (bk.length < n) {
    let mr=-1, mi=0, mc=0;
    for (let i=0;i<bk.length;i++) {
      for (let ch=0;ch<3;ch++) {
        let lo=255,hi=0;
        for (const p of bk[i]) { if(p[ch]<lo)lo=p[ch]; if(p[ch]>hi)hi=p[ch]; }
        if (hi-lo>mr) { mr=hi-lo; mi=i; mc=ch; }
      }
    }
    if (mr<=0) break;
    const b=bk.splice(mi,1)[0];
    b.sort((a,b2)=>a[mc]-b2[mc]);
    const mid=b.length>>1;
    if (mid>0&&mid<b.length) bk.push(b.slice(0,mid),b.slice(mid));
    else bk.push(b);
  }
  return bk.map(b => {
    const n2=b.length;
    return [Math.round(b.reduce((s,p)=>s+p[0],0)/n2),
            Math.round(b.reduce((s,p)=>s+p[1],0)/n2),
            Math.round(b.reduce((s,p)=>s+p[2],0)/n2)];
  });
}

function nearest(r,g,b,pal) {
  let md=Infinity,mi=0;
  for (let i=0;i<pal.length;i++) {
    const dr=r-pal[i][0],dg=g-pal[i][1],db=b-pal[i][2];
    const d=dr*dr+dg*dg+db*db;
    if (d<md) { md=d; mi=i; }
  }
  return mi;
}

function step(c,r,R,G,B) {
  const nx=c/COLS,ny=r/ROWS;
  const luma=0.299*R+0.587*G+0.114*B;
  if (ny>0.815) return 6;
  if (ny>0.78 && G>75 && G>R*0.6 && luma<160) return 6;
  const inB=pip(c,r,MG);
  if (inB && ny<0.25 && luma<55 && nx>0.27 && nx<0.62) return 4;
  if (inB && ny<0.21 && luma<70 && nx>0.30 && nx<0.58) return 4;
  if (inB && R>150 && G>110 && B>70 && R-B>30 && luma>110 && ny<0.42 && nx>0.35) return 5;
  if (inB && R>160 && G>120 && B>80 && R-B>25 && luma>120 && ny<0.36) return 5;
  if (inB) {
    if (nx<0.47) return 2;
    if (nx>0.53) return 3;
    return 1;
  }
  return 0;
}

async function main() {
  const {data:raw} = await sharp(REF).resize(COLS,ROWS,{fit:'fill'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const px=[];
  for (let i=0;i<COLS*ROWS;i++) px.push([raw[i*3],raw[i*3+1],raw[i*3+2]]);

  const pal = medianCut(px.slice(), NPAL);
  while (pal.length < NPAL) pal.push([0,0,0]);
  console.log('Palette:',pal.length,'colors');

  const cd = new Uint8Array(COLS*ROWS*2);
  const stepCounts=[0,0,0,0,0,0,0];
  for (let r=0;r<ROWS;r++) {
    for (let c=0;c<COLS;c++) {
      const i=r*COLS+c;
      const [R,G,B]=px[i];
      const ci=nearest(R,G,B,pal);
      const s=step(c,r,R,G,B);
      const l=Math.min(15,Math.floor((0.299*R+0.587*G+0.114*B)/16));
      cd[i*2]=ci;
      cd[i*2+1]=(s<<4)|l;
      stepCounts[s]++;
    }
  }
  console.log('Step counts:',stepCounts);

  const {data:rawF} = await sharp(REF)
    .resize(COLS,ROWS,{fit:'fill'}).removeAlpha().raw()
    .toBuffer({resolveWithObject:true});
  const fineRef = await sharp(REF).resize(COLS*2,ROWS*2,{fit:'fill'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const fRaw = fineRef.data;
  const FC=FINE_COLS,FR=FINE_ROWS,FX=FINE_X0,FY=FINE_Y0;
  const fd = new Uint8Array(FC*FR*2);
  let fCount=0;
  for (let r=0;r<FR;r++) {
    for (let c=0;c<FC;c++) {
      const srcR=FY*2+r, srcC=FX*2+c;
      const si=srcR*(COLS*2)+srcC;
      const R=fRaw[si*3],G=fRaw[si*3+1],B=fRaw[si*3+2];
      const ci=nearest(R,G,B,pal);
      const luma=0.299*R+0.587*G+0.114*B;
      const l=Math.min(15,Math.floor(luma/16));
      const coarseC=Math.floor(srcC/2),coarseR=Math.floor(srcR/2);
      let s=step(coarseC,coarseR,R,G,B);
      fd[(r*FC+c)*2]=ci;
      fd[(r*FC+c)*2+1]=(s<<4)|l;
      fCount++;
    }
  }
  console.log('Fine cells:',fCount);

  const ph=pal.map(c=>c.map(v=>v.toString(16).padStart(2,'0')).join('')).join('');
  const b64=Buffer.from(cd).toString('base64');
  const fb64=Buffer.from(fd).toString('base64');

  console.log('Palette hex:',ph.length,'chars');
  console.log('Coarse b64:',b64.length,'chars');
  console.log('Fine b64:',fb64.length,'chars');
  console.log('Total data:',ph.length+b64.length+fb64.length,'chars');

  const out=`var NC=${COLS},NR=${ROWS},FC=${FC},FR=${FR},FX=${FX},FY=${FY};
var PX='${ph}';
var D=atob('${b64}');
var FD=atob('${fb64}');`;
  writeFileSync('/tmp/kiss-data.js',out);
  console.log('Written /tmp/kiss-data.js, size:',out.length);
}

main().catch(e=>{console.error(e);process.exit(1);});
