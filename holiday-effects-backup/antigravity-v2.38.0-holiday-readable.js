function JDd(a=new Date){
var b=a.getFullYear(),c=a.getMonth();
a=a.getDate();
return b===2026&&c===11||b===2027&&c===0&&a===1}
function KDd({
featureEnabled:a,ignoreDate:b,now:c=new Date}
){
return a?b||JDd(c):!1}
function LDd(a){
return 1-Math.min(1,Math.max(0,a)/24)*.94}
;
const MDd=175*(1+.36);
var NDd={
hazeRgb:"196,224,255",hazeAlpha0:.13,hazeAlpha1:.05,speckRgb:"230,242,255",speckAlphaScale:1,fernRgb:"226,240,255",fernAlphaScale:1,rimRgb:"235,246,255",rimAlpha:.42}
,ODd={
hazeRgb:"110,162,218",hazeAlpha0:.14,hazeAlpha1:.055,speckRgb:"74,128,188",speckAlphaScale:.85,fernRgb:"62,118,182",fernAlphaScale:1.05,rimRgb:"92,152,216",rimAlpha:.42}
;
function R4(a){
return Math.max(0,Math.min(1,a))}

function PDd(a){
var b=a|0;
return()=>{
b=b+1831565813|0;
var c=Math.imul(b^b>>>15,1|b);
c^=c+Math.imul(c^c>>>7,61|c);
return((c^c>>>14)>>>0)/4294967296}
}
function QDd(a,b,c){
var d=Math.min(2,window.devicePixelRatio||1);
b=Math.max(0,b);
c=Math.max(0,c);
a.width=Math.max(1,Math.round(b*d));
a.height=Math.max(1,Math.round(c*d));
a.style.width=`${
b}
px`;
a.style.height=`${
c}
px`;
a=a.getContext("2d");
if(!a)return null;
a.setTransform(d,0,0,d,0,0);
return a}
const RDd=new Map,SDd=new Map;

function TDd(a,b){
var c=a.get(b);
c!==void 0&&(a.delete(b),a.set(b,c));
return c}
function UDd(a,b,c){
if(a.size>=16){
let d=a.keys().next().value;
d!==void 0&&a.delete(d)}
a.set(b,c)}

function VDd(a,b,c){
var d=`${
a}
:${
b.toFixed(3)}
`,f=TDd(RDd,d);
if(!f){
f=175*b;
var g=PDd(a),h=Math.round(1300*b),k=[];
for(let l=0;
l<h;
l++){
let m=Math.pow(g(),1.7)*f,n=g()*Math.PI/2,p=g(),q=g()<.08;
k.push({
x:Math.cos(n)*m,y:Math.sin(n)*m,d:m,baseAlpha:.05+p*.3,size:q?1.4:.8}
)}
f=k;
UDd(RDd,d,f)}
d=`${
d}
:${
c.toFixed(1)}
`;
g=TDd(SDd,d);
if(!g){
let l=PDd(a+99);
g=[];
for(h=c-2;
h<150*b;
h+=9+l()*7)g.push({
x:h,y:0,a:Math.PI/2+(l()-.5)*.9,d:h}
);
for(h=c-2;
h<84*b+12;
h+=9+l()*7)g.push({
x:0,y:h,a:(l()-.5)*.9,d:h*1.7}
);

for(h=0;
h<2;
h++)k=Math.PI+(h+.5)/2*(Math.PI/2),g.push({
x:c+Math.cos(k)*c,y:c+Math.sin(k)*c,a:k+Math.PI+(l()-.5)*.4,d:30*b}
);
g=g.map((m,n)=>{
var p=1-R4(m.d/(150*b)),q=(5+24*Math.pow(p,1.3))*Math.pow(b,.5)*(.6+l()*.7);
return{
seed:a*13+n*101,x:m.x,y:m.y,a:m.a,len:q,near:p,baseAlpha:.1+.3*p}
}
);
UDd(SDd,d,g)}
return{
specks:f,ferns:g}
}

function WDd(a,b,c,d,f,g,h,k,l){
if(!(l<=0||g<2.5)){
var m=PDd(b),n=Math.max(3,Math.round(g/4.5)),p=g/n,q=c,r=d;
for(d=1;
d<=n;
d++){
f+=(m()-.5)*.16;
var t=d/n,v=(d-1)/n;
let w=m();
c=m();
let x=q+Math.cos(f)*p,y=r+Math.sin(f)*p;
v<l&&(v=R4((l-v)*n),a.globalAlpha=R4(k*(1-t*.7)),a.lineWidth=Math.max(.45,(1.05-h*.28)*(1-t*.45)),a.beginPath(),a.moveTo(q,r),a.lineTo(q+(x-q)*v,r+(y-r)*v),a.stroke(),(h<1||h<2&&g>13)&&d<n&&v>=1&&(q=g*.36*(1-t*.8)*(.7+w*.6),r=R4((l-t)/(1-t+.001)*1.15),t=(b*31+d*7)%2147483E3,WDd(a,
t+1,x,y,f+.95,q,h+1,k*.8,r),WDd(a,t+2,x,y,f-.95,q*(.6+c*.6),h+1,k*.8,r)));
q=x;
r=y}
}
}

function XDd(a,b,c,d,f,g,h,k,l,m){
var n=175*g*(.25+.75*k);
if(!(n<=1)){
l=Math.max(1,Math.min(l,n));
g=VDd(h,g,l);
a.save();
a.translate(b,c);
a.scale(d,f);
b=a.createRadialGradient(0,0,0,0,0,n);
b.addColorStop(0,`rgba(${
m.hazeRgb}
,${
m.hazeAlpha0*k}
)`);
b.addColorStop(.45,`rgba(${
m.hazeRgb}
,${
m.hazeAlpha1*k}
)`);
b.addColorStop(1,`rgba(${
m.hazeRgb}
,0)`);
a.fillStyle=b;
a.fillRect(0,0,n,n);
b=.35*m.speckAlphaScale*k;
if(b>.002){
c=Array.from({
length:8}
,()=>[]);
for(var p of g.specks)p.d>n||c[Math.min(7,Math.floor((1-
p.d/n)*p.baseAlpha*m.speckAlphaScale*k/b*8))].push(p);
a.fillStyle=`rgb(${
m.speckRgb}
)`;
for(p=0;
p<8;
p++)if(d=c[p],d.length!==0){
a.globalAlpha=R4((p+.5)/8*b);
for(var q of d)a.fillRect(q.x,q.y,q.size,q.size)}
}
a.strokeStyle=`rgb(${
m.fernRgb}
)`;
for(let r of g.ferns)WDd(a,r.seed,r.x,r.y,r.a,r.len,0,r.baseAlpha*m.fernAlphaScale,R4(k*1.7-(1-r.near)*.7));
a.globalAlpha=1;
q=a.createRadialGradient(0,0,0,0,0,n*.9);
q.addColorStop(0,`rgba(${
m.rimRgb}
,${
m.rimAlpha*k}
)`);
q.addColorStop(1,`rgba(${
m.rimRgb}
,0)`);
a.strokeStyle=
q;
a.lineWidth=1;
a.beginPath();
a.moveTo(n,.5);
a.lineTo(l,.5);
a.arc(l,l,Math.max(.5,l-.5),-Math.PI/2,Math.PI,!0);
a.lineTo(.5,n);
a.stroke();
a.restore()}
}
function YDd({
ctx:a,width:b,height:c,grow:d,topRightRadius:f=20,bottomLeftRadius:g=20,palette:h=NDd}
){
a.clearRect(0,0,b,c);
if(!(d<.01||b<=0||c<=0)){
var k=b<=0?0:Math.min(1,b*.92/MDd);
k<=0||(XDd(a,b,0,-1,1,k,7,d,f,h),XDd(a,0,c,1,-1,.36*k,23,d,g,h))}
}
function ZDd(a,b){
a=Number.parseFloat(a[b]);
return Number.isFinite(a)&&a>0?a:20}
;
function $Dd(a){
return a?"true":"false"}
function aEd(a){
return a!=="false"}
function bEd(){
var [a,b]=Qk("jetski.seasonalTouches.enabled",$Dd,aEd,!0);
return[a,b]}
function cEd(){
var a=Kk().get("holidayFrost");
return KDd({
featureEnabled:!!a?.enabled,ignoreDate:!!a?.ignoreDate}
)}
;
var eEd=({
cardRef:a,hidden:b,subscribeTextLength:c,getTextLength:d}
)=>{
var f=cEd(),g=!!Id();
return f&&!b&&g?F.createElement(dEd,{
cardRef:a,subscribeTextLength:c,getTextLength:d}
):null}
;

const dEd=({
cardRef:a,subscribeTextLength:b,getTextLength:c}
)=>{
var [d]=bEd(),f=cm(zD),g=Vp();
return d?F.createElement(fEd,{
cardRef:a,palette:f==="light"?ODd:NDd,reducedMotion:g,subscribeTextLength:b,getTextLength:c}
):null}
,fEd=({
cardRef:a,palette:b,reducedMotion:c,subscribeTextLength:d,getTextLength:f}
)=>{
var g=(0,F.useRef)(null),h=(0,F.useRef)(null),k=(0,F.useRef)(b),l=(0,F.useRef)(null);
(0,F.useEffect)(()=>{
k.current=b;
l.current?.()}
,[b]);
(0,F.useEffect)(()=>{
var m=g.current,n=h.current,p=a.current??
m?.parentElement??null;
if(m&&n&&p){
var q=null,r=0,t=0,v=20,w=20,x=LDd(f()),y=c?1:0,z=0,A=0,B=!1,C=()=>{
!q||r<=0||t<=0||YDd({
ctx:q,width:r,height:t,grow:c?1:y,topRightRadius:v,bottomLeftRadius:w,palette:k.current}
)}
;
l.current=C;
var D=()=>{
n.style.opacity=x.toFixed(3)}
,E=()=>{
z!==0&&(window.cancelAnimationFrame(z),z=0);
A=0}
,G=O=>{
z=0;
if(B||document.hidden)A=0;
else{
var P=A>0?Math.min(.05,(O-A)/1E3):.016;
A=O;
O=x-y;
Math.abs(O)>.003?(y+=O*Math.min(1,P*(O>0?1.1:3.4)),C(),z=window.requestAnimationFrame(G)):
(y!==x&&(y=x,C()),A=0)}
}
,I=()=>{
!(B||c||document.hidden)&&z===0&&Math.abs(x-y)>.003&&(A=0,z=window.requestAnimationFrame(G))}
,J=()=>{
var O=m.clientWidth,P=m.clientHeight;
if(!(O<=0||P<=0)){
var Q=window.getComputedStyle(p);
v=ZDd(Q,"borderTopRightRadius");
w=ZDd(Q,"borderBottomLeftRadius");
r=O;
t=P;
q=QDd(n,r,t);
C();
I()}
}
;
c?(n.style.transition="opacity 220ms ease",D()):(n.style.transition="",n.style.opacity="1");
J();
var K=new ResizeObserver(()=>{
J()}
);
K.observe(p);
var L=d(O=>{
O=LDd(O);
O!==x&&(x=O,c?D():
I())}
),N=()=>{
document.hidden?E():I()}
;
document.addEventListener("visibilitychange",N);
return()=>{
B=!0;
l.current=null;
E();
K.disconnect();
L();
document.removeEventListener("visibilitychange",N)}
}
}
,[a,f,c,d]);
return F.createElement("div",{
ref:g,"aria-hidden":"true","data-testid":"holiday-frost-overlay",className:"pointer-events-none absolute inset-0 -z-[1] overflow-hidden rounded-[inherit]"}
,F.createElement("canvas",{
ref:h,className:"absolute left-0 top-0 block"}
))}
;
var gEd={
flakeRgb:"255,255,255",flakeAlphaScale:1,puffRgb:"255,255,255",puffAlphaScale:.85,driftTopRgba:"rgba(255,255,255,0.98)",driftBottomRgba:"rgba(206,224,246,0.95)"}
,hEd={
flakeRgb:"110,162,218",flakeAlphaScale:.85,puffRgb:"92,152,216",puffAlphaScale:.78,driftTopRgba:"rgba(235,245,255,0.98)",driftBottomRgba:"rgba(168,204,240,0.92)",driftStrokeRgba:"rgba(92,152,216,0.38)"}
;
function S4(a){
return Math.max(0,Math.min(1,a))}

function iEd(){
var a=5;
return()=>{
a=a+1831565813|0;
var b=Math.imul(a^a>>>15,1|a);
b^=b+Math.imul(b^b>>>7,61|b);
return((b^b>>>14)>>>0)/4294967296}
}

function jEd(){
var a=iEd(),b=[],c=[],d=0,f=0,g={
x:0,y:0,w:0}
,h=new Float32Array(0),k=new Float32Array(0),l=!0,m=null,n=null,p=null,q=null,r=-1,t=(v,w)=>{
v.x=a()*d;
v.y=w?-4:a()*Math.max(1,g.y);
v.vy=13+a()*16;
v.r=.6+a();
v.a=.35+a()*.5;
v.sw=.6+a()*1.2;
v.ph=a()*6.28;
return v}
;
return{
resize(v,w,x){
d=v;
f=w;
g=x;
v=Math.max(2,Math.round(g.w));
if(v!==h.length)for(h=new Float32Array(v),k=new Float32Array(v),w=0;
w<v;
w++){
h[w]=Math.max(.3,1.6+1.1*Math.sin(w*.045+1)+.7*Math.sin(w*.13+4)+.4*Math.sin(w*.31))*S4((Math.min(w,
v-1-w)-16)/22);
a:{
x=Math.min(w,v-1-w);
if(x>=26){
x=0;
break a}
x=26-x;
x=26-Math.sqrt(Math.max(0,676-x*x))}
k[w]=x}
l=!0;
if(b.length===0&&d>0&&f>0)for(v=0;
v<34;
v++)b.push(t({
x:0,y:0,vy:0,r:0,a:0,sw:0,ph:0}
,!1))}
,puff(v,w){
var x=h.length;
if(!(x<=24)){
for(var y=0;
y<x;
y++)h[y]*=w;
l=!0;
for(w=0;
w<v;
w++)y=12+Math.floor(a()*(x-24)),c.push({
x:g.x+y,y:g.y+k[y]-2,vx:(a()-.5)*46,vy:-(8+a()*30),life:0,max:.7+a()*.6,r:.7+a()*.9}
)}
}
,hasActivePuffs(){
return c.length>0}
,stepAndDraw(v,w,x,y){
var z=h.length;
v.clearRect(0,
0,d,f);
if(!(d<=0||f<=0||z<=32)){
if(x>0){
v.fillStyle=`rgb(${
y.flakeRgb}
)`;
for(var A of b){
var B=A.y;
A.y+=A.vy*x;
A.x+=Math.sin(w*A.sw+A.ph)*7*x;
var C=Math.round(A.x-g.x);
if(C>8&&C<z-8){
var D=g.y+k[C]-h[C];
if(B<D&&A.y>=D){
B=!1;
for(D=-5;
D<=5;
D++){
let E=C+D;
if(E>=0&&E<z){
let G=Math.min(5.5*S4((Math.min(E,z-1-E)-16)/22),h[E]+.3*A.r*Math.exp(-D*D/8));
G>h[E]&&(h[E]=G,B=!0)}
}
B&&(l=!0);
t(A,!0);
continue}
}
A.y>f+4&&t(A,!0);
C=A.a*y.flakeAlphaScale*S4(A.y/22)*(A.y>g.y+4?S4(1-(A.y-(g.y+4))/18):1);
C>.01&&(v.globalAlpha=
S4(C),v.beginPath(),v.arc(A.x,A.y,A.r,0,Math.PI*2),v.fill())}
}
if(c.length>0)for(v.fillStyle=`rgb(${
y.puffRgb}
)`,w=c.length-1;
w>=0;
w--)A=c[w],A.life+=x,A.life>A.max?c.splice(w,1):(A.vy+=70*x,A.x+=A.vx*x,A.y+=A.vy*x,v.globalAlpha=S4(y.puffAlphaScale*(1-A.life/A.max)),v.beginPath(),v.arc(A.x,A.y,A.r,0,Math.PI*2),v.fill());
v.globalAlpha=1;
if(l||!m){
x=new Path2D;
x.moveTo(g.x+16,g.y+k[16]+.6);
for(w=16;
w<z-16;
w++)x.lineTo(g.x+w,g.y+k[w]-h[w]);
for(z=z-16-1;
z>=16;
z--)x.lineTo(g.x+z,g.y+k[z]+.6);
x.closePath();

m=x;
l=!1}
n&&p===v&&q===y&&r===g.y||(z=v.createLinearGradient(0,g.y-6,0,g.y+3),z.addColorStop(0,y.driftTopRgba),z.addColorStop(1,y.driftBottomRgba),n=z,p=v,q=y,r=g.y);
v.fillStyle=n;
v.fill(m);
y.driftStrokeRgba&&(v.strokeStyle=y.driftStrokeRgba,v.lineWidth=.75,v.stroke(m))}
}
}
}
;
var lEd=({
hidden:a,suppressDismissButton:b=!1,subscribeTextLength:c,getTextLength:d}
)=>{
var f=cEd(),g=!!Id();
return f&&!a&&g?F.createElement(kEd,{
suppressDismissButton:b,subscribeTextLength:c,getTextLength:d}
):null}
;

const kEd=({
suppressDismissButton:a,subscribeTextLength:b,getTextLength:c}
)=>{
var [d,f]=bEd(),g=cm(zD),h=Vp(),k=(0,F.useCallback)(()=>{
f(!1)}
,[f]);
return d?F.createElement(mEd,{
palette:g==="light"?hEd:gEd,reducedMotion:h,suppressDismissButton:a,subscribeTextLength:b,getTextLength:c,onHideSeasonalTouches:k}
):null}
,mEd=({
palette:a,reducedMotion:b,suppressDismissButton:c,subscribeTextLength:d,getTextLength:f,onHideSeasonalTouches:g}
)=>{
var h=tzd(),k=c||h,l=(0,F.useRef)(null),m=(0,F.useRef)(null),n=(0,F.useRef)(a),
p=(0,F.useRef)(null),q=(0,F.useRef)(!0);
c=(0,F.useId)();
var [r,t]=(0,F.useState)(!1);
h=(0,F.useMemo)(()=>[{
label:"Hide Seasonal Touches",icon:F.createElement(dA,{
name:"visibility_off",size:14}
),testId:"hide-seasonal-touches-menu-item",onClick:g}
],[g]);
(0,F.useEffect)(()=>{
n.current=a;
p.current?.()}
,[a]);
(0,F.useEffect)(()=>{
var v=l.current,w=m.current;
if(v&&w){
var x=jEd(),y=null,z=0,A=0,B=0,C=0,D=!1,E=!0,G=f(),I=0,J=()=>{
y&&x.stepAndDraw(y,0,0,n.current)}
;
p.current=()=>{
b&&J()}
;
var K=()=>{
z!==0&&
(window.cancelAnimationFrame(z),z=0);
B=A=0}
,L=T=>{
z=0;
if(D||document.hidden||!E)B=A=0;
else{
if(!(!x.hasActivePuffs()&&B>0&&T-B<33)){
var V=A>0?Math.min(.05,(T-A)/1E3):.016;
B=A=T;
y&&x.stepAndDraw(y,T/1E3,V,n.current)}
z=window.requestAnimationFrame(L)}
}
,N=()=>{
D||b||document.hidden||!E||z!==0||(B=A=0,z=window.requestAnimationFrame(L))}
,O=()=>{
var T=v.clientWidth;
if(!(T<=0||T===C)){
C=T;
var V=T+32;
w.style.left="-16px";
w.style.top="-101px";
y=QDd(w,V,124);
x.resize(V,124,{
x:11,y:96,w:T+10}
);
b?J():N()}
}
;
O();

var P=new ResizeObserver(()=>{
O()}
);
P.observe(v);
var Q=new IntersectionObserver(T=>{
E=(T=T[T.length-1])?T.isIntersecting:!1;
(q.current=E)?N():(K(),t(!1))}
,{
rootMargin:"120px"}
);
Q.observe(v);
var R=d(T=>{
if(!b&&!document.hidden&&E){
var V=performance.now();
T===0&&G>=2?x.puff(22,.04):T>0&&V-I>90&&(I=V,x.puff(5,.74))}
G=T}
),S=()=>{
document.hidden?K():N()}
;
document.addEventListener("visibilitychange",S);
return()=>{
D=!0;
p.current=null;
K();
P.disconnect();
Q.disconnect();
R();
document.removeEventListener("visibilitychange",
S)}
}
}
,[f,b,d]);
(0,F.useEffect)(()=>{
var v=l.current;
if(!v||k)t(!1);
else{
var w=0,x=-1,y=-1,z=B=>{
B.buttons===0&&q.current&&!document.hidden&&(x=B.clientX,y=B.clientY,w===0&&(w=window.requestAnimationFrame(()=>{
w=0;
if(!q.current||document.hidden)t(!1);
else{
var C=v.getBoundingClientRect();
t(C.width>0&&x>=C.left-16&&x<=C.right+16&&y>=C.top-5-96&&y<=C.bottom)}
}
)))}
,A=()=>{
w!==0&&(window.cancelAnimationFrame(w),w=0);
t(!1)}
;
window.addEventListener("pointermove",z,{
passive:!0}
);
window.addEventListener("blur",
A);
document.documentElement.addEventListener("pointerleave",A);
return()=>{
w!==0&&window.cancelAnimationFrame(w);
window.removeEventListener("pointermove",z);
window.removeEventListener("blur",A);
document.documentElement.removeEventListener("pointerleave",A)}
}
}
,[k]);
return F.createElement("div",{
ref:l,"data-testid":"holiday-snow-overlay",className:"pointer-events-none absolute inset-0 z-[2]",style:{
contain:"layout"}
}
,F.createElement("canvas",{
ref:m,"aria-hidden":"true",className:"pointer-events-none absolute block"}
),
F.createElement(FI,{
items:h,asChild:!0}
,F.createElement("div",{
"data-testid":"holiday-snow-ridge-hit",className:"pointer-events-auto absolute -top-[8px] left-4 right-4 h-[8px]"}
)),!k&&F.createElement(F.Fragment,null,F.createElement("button",{
type:"button","data-testid":"holiday-frost-dismiss-button","data-tooltip-id":c,"aria-label":"Hide Seasonal Touches",onClick:g,style:{
top:-97,right:-12}
,className:`absolute z-[3] inline-flex h-6 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-border bg-card/95 px-2.5 text-[11px] font-medium text-foreground/90 shadow-md transition-[opacity,background-color] duration-150 hover:bg-secondary hover:text-foreground focus:pointer-events-auto focus:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
r?
"pointer-events-auto opacity-100":"pointer-events-auto can-hover:pointer-events-none can-hover:opacity-0"}
`}
,F.createElement("span",null,"Hide snow"),F.createElement(dA,{
name:"close",size:12}
)),F.createElement(TI,{
id:c,place:"top",delayShow:200}
,"Hide Seasonal Touches")))}
;
