const CH='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function sha256(m){const K=[],H=[];let n=2,c=0;const f=x=>(x-Math.floor(x))*4294967296|0;while(c<64){let p=true;for(let i=2;i*i<=n;i++)if(n%i===0){p=false;break}if(p){if(c<8)H[c]=f(Math.sqrt(n));K[c++]=f(Math.cbrt(n))}n++}
const l=m.length,b=new Uint8Array(((l+8>>6)+1)*64);b.set(m);b[l]=128;new DataView(b.buffer).setUint32(b.length-4,l*8);const w=new Int32Array(64),d=new DataView(b.buffer),r=(x,k)=>x>>>k|x<<32-k;
for(let o=0;o<b.length;o+=64){for(let i=0;i<16;i++)w[i]=d.getInt32(o+i*4);for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=w[i-16]+(r(x,7)^r(x,18)^x>>>3)+w[i-7]+(r(y,17)^r(y,19)^y>>>10)|0}
let[a,e1,e2,e3,e,g1,g2,g3]=H;for(let i=0;i<64;i++){const t=g3+(r(e,6)^r(e,11)^r(e,25))+(e&g1^~e&g2)+K[i]+w[i]|0,u=(r(a,2)^r(a,13)^r(a,22))+(a&e1^a&e2^e1&e2)|0;g3=g2;g2=g1;g1=e;e=e3+t|0;e3=e2;e2=e1;e1=a;a=t+u|0}
[a,e1,e2,e3,e,g1,g2,g3].forEach((v,i)=>H[i]=H[i]+v|0)}
const out=new Uint8Array(32),v=new DataView(out.buffer);H.forEach((x,i)=>v.setInt32(i*4,x));return out}
const bytes=s=>new TextEncoder().encode(s);
function sign(key,payload,account){const k=new Uint8Array(64);k.set(bytes(key));const m=bytes('GC5|'+payload+'|'+account),a=new Uint8Array(64+m.length),b=new Uint8Array(96);for(let i=0;i<64;i++){a[i]=k[i]^54;b[i]=k[i]^92}a.set(m,64);b.set(sha256(a),64);const h=sha256(b);let s='';for(let n=0;n<18;n++){let v=0;for(let j=0;j<5;j++){const t=n*5+j;v=v*2+(h[t>>3]>>7-t%8&1)}s+=CH[v]}return s}
function makeSerial(key,end,account,nonce){const days=Math.round((Date.UTC(...end.split('-').map((x,i)=>i===1?x-1:+x))-Date.UTC(2020,0,1))/864e5);let p='';for(const[v,n]of[[days,3],[nonce,4]])for(let i=n-1;i>=0;i--)p+=CH[Math.floor(v/32**i)%32];return(p+sign(key,p,account||'0')).match(/.{5}/g).join('-')}
