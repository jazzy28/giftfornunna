import sharp from 'sharp';
import { writeFileSync } from 'fs';

const SZ = 200;
const NPAL = 128;
const REF = '/cursor/stores/bot/refs/the-kiss-reference-2.png';

const FINE_SCALE = 3;
const FINE_X0 = 55, FINE_Y0 = 16, FINE_W = 66, FINE_H = 48;
const FC = FINE_W * FINE_SCALE, FR = FINE_H * FINE_SCALE;

const M = [
  [300,28],[335,27],[370,30],[402,40],[430,56],[455,78],[477,105],
  [496,138],[512,176],[525,220],[534,268],[540,320],[543,355],
  [540,395],[534,435],[525,475],[512,510],[496,542],[477,570],
  [458,595],[438,616],[418,633],[398,646],[375,655],[350,660],[300,662],
  [250,660],[225,655],[202,646],[182,633],[162,616],[142,595],
  [123,570],[104,542],[88,510],[75,475],[66,435],[60,395],
  [57,355],[60,320],[66,268],[75,220],[88,176],[104,138],
  [123,105],[145,78],[170,56],[198,40],[230,30],[265,27]
].map(p => [p[0]*SZ/600, p[1]*SZ/800]);

function pip(x,y,poly) {
  let c=false;
  for (let i=0,j=poly.length-1;i<poly.length;j=i++)
    if ((poly[i][1]>y)!==(poly[j][1]>y) &&
        x<(poly[j][0]-poly[i][0])*(y-poly[i][1])/(poly[j][1]-poly[i][1])+poly[i][0]) c=!c;
  return c;
}

function kMeans(pixels, k, iters=12) {
  const n = pixels.length;
  const centers = [];
  const step = Math.max(1, Math.floor(n / k));
  for (let i = 0; i < k; i++) centers.push([...pixels[Math.min(i * step, n-1)]]);
  const assign = new Int32Array(n);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) {
      let md = Infinity, mi = 0;
      for (let j = 0; j < centers.length; j++) {
        const dr=pixels[i][0]-centers[j][0], dg=pixels[i][1]-centers[j][1], db=pixels[i][2]-centers[j][2];
        const d = dr*dr + dg*dg + db*db;
        if (d < md) { md = d; mi = j; }
      }
      assign[i] = mi;
    }
    const sums = centers.map(() => [0,0,0,0]);
    for (let i = 0; i < n; i++) {
      const c = assign[i];
      sums[c][0] += pixels[i][0]; sums[c][1] += pixels[i][1]; sums[c][2] += pixels[i][2]; sums[c][3]++;
    }
    for (let j = 0; j < centers.length; j++) {
      if (sums[j][3] > 0) {
        centers[j][0] = Math.round(sums[j][0]/sums[j][3]);
        centers[j][1] = Math.round(sums[j][1]/sums[j][3]);
        centers[j][2] = Math.round(sums[j][2]/sums[j][3]);
      }
    }
  }
  return centers;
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
  const nx=c/SZ,ny=r/SZ;
  const luma=0.299*R+0.587*G+0.114*B;
  if (ny>0.815) return 6;
  if (ny>0.78 && G>70 && G>R*0.55 && luma<165) return 6;
  const inB=pip(c,r,M);
  if (inB && ny<0.26 && luma<55 && nx>0.26 && nx<0.62) return 4;
  if (inB && ny<0.22 && luma<75 && nx>0.28 && nx<0.60) return 4;
  if (inB && R>145 && G>105 && B>65 && R-B>28 && luma>105) {
    if (ny<0.42 && nx>0.33) return 5;
    if (ny<0.36) return 5;
  }
  if (inB) {
    if (nx<0.47) return 2;
    if (nx>0.53) return 3;
    return 1;
  }
  return 0;
}

async function main() {
  const {data:raw} = await sharp(REF)
    .resize(SZ,SZ,{fit:'cover',position:'center'})
    .removeAlpha().raw().toBuffer({resolveWithObject:true});
  const px=[];
  for (let i=0;i<SZ*SZ;i++) px.push([raw[i*3],raw[i*3+1],raw[i*3+2]]);

  const pal = kMeans(px, NPAL, 16);
  console.log('Palette:',pal.length,'colors');

  const cd = new Uint8Array(SZ*SZ*2);
  const sc=[0,0,0,0,0,0,0];
  for (let r=0;r<SZ;r++) {
    for (let c=0;c<SZ;c++) {
      const i=r*SZ+c, [R,G,B]=px[i];
      const ci=nearest(R,G,B,pal);
      const s=step(c,r,R,G,B);
      const l=Math.min(15,Math.floor((0.299*R+0.587*G+0.114*B)/16));
      cd[i*2]=ci; cd[i*2+1]=(s<<4)|l; sc[s]++;
    }
  }
  console.log('Step counts:',sc);

  const {data:fRaw} = await sharp(REF)
    .resize(SZ*FINE_SCALE,SZ*FINE_SCALE,{fit:'cover',position:'center'})
    .removeAlpha().raw().toBuffer({resolveWithObject:true});
  const fStride = SZ*FINE_SCALE;
  const fd = new Uint8Array(FC*FR*2);
  for (let r=0;r<FR;r++) {
    for (let c=0;c<FC;c++) {
      const srcR=FINE_Y0*FINE_SCALE+r, srcC=FINE_X0*FINE_SCALE+c;
      const si2=srcR*fStride+srcC;
      const R=fRaw[si2*3],G=fRaw[si2*3+1],B=fRaw[si2*3+2];
      const ci=nearest(R,G,B,pal);
      const luma=0.299*R+0.587*G+0.114*B;
      const l=Math.min(15,Math.floor(luma/16));
      const coarseC=Math.floor(srcC/FINE_SCALE),coarseR=Math.floor(srcR/FINE_SCALE);
      const s=step(coarseC,coarseR,R,G,B);
      fd[(r*FC+c)*2]=ci;
      fd[(r*FC+c)*2+1]=(s<<4)|l;
    }
  }
  console.log('Fine cells:',FC*FR,'(',FC,'x',FR,')');

  const ph=pal.map(c=>c.map(v=>v.toString(16).padStart(2,'0')).join('')).join('');
  const b64=Buffer.from(cd).toString('base64');
  const fb64=Buffer.from(fd).toString('base64');
  console.log('Palette hex:',ph.length,'chars');
  console.log('Coarse b64:',b64.length,'chars');
  console.log('Fine b64:',fb64.length,'chars');
  console.log('Total data:',ph.length+b64.length+fb64.length,'chars');

  const out=`var SZ=${SZ},FS=${FINE_SCALE},FX0=${FINE_X0},FY0=${FINE_Y0},FW=${FINE_W},FH=${FINE_H},FC=${FC},FR=${FR};
var PX='${ph}';
var D=atob('${b64}');
var FD=atob('${fb64}');`;
  writeFileSync('/tmp/kiss-data.js',out);
  console.log('Written /tmp/kiss-data.js, size:',out.length);
}

main().catch(e=>{console.error(e);process.exit(1);});
