const FS=`#version 300 es
precision highp float; out vec4 o; uniform vec2 uR,uJ; uniform float uT,uS; uniform int uK;
#define PI 3.14159265
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float rb(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*h*k/6.;}
float el(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a<1e-3?-min(r.x,r.y):a*(a-1.)/b;}
float gM; // material of the nearest surface: 0 black gloss, 1 chrome
float sq(){float c=.5-.5*cos(uT*2.*PI);return c*c*(3.-2.*c);}
float map(vec3 p){
 if(uK==0){
  float s=sq(),h=mix(.86,.68,s),w=.86*sqrt(.86/h);
  p.xz=R(.70+.12*sin(uT*2.*PI))*p.xz;
  float ball=el(p,vec3(w,h,w));
  float top=rb(p-vec3(0,h+.19,0),vec3(1.28,.2,1.28),.075), bot=rb(p+vec3(0,h+.19,0),vec3(1.28,.2,1.28),.075);
  float g=min(abs(p.y-h-.19),abs(p.y+h+.19)); // thin groove around each slab
  float sl=min(top,bot); sl=max(sl,-(max(g-.012,-(max(abs(p.x),abs(p.z))-1.255))));
  gM=ball<sl?1.:0.; return min(ball,sl);
 }
 float s=sq(); p.xz=R(-.58+.22*sin(uT*2.*PI))*p.xz; p.y+=.12; p.x+=.12;
 float cube=rb(p,vec3(.80),.10);
 vec3 c=mix(vec3(.98,1.30,.86),vec3(.54,.62,.54),s);
 vec3 q=p-c; float wob=.035*sin(q.x*4.+uT*2.*PI)*sin(q.y*4.3+1.)*sin(q.z*3.7);
 float b=length(q)-.60+wob*(1.-s*.5);
 float b2=length(p-mix(vec3(-.95,1.40,.55),vec3(-.45,.86,.42),s))-.24;
 float liquid=smin(b,b2,.55);
 float d=smin(cube,liquid,.62); gM=smoothstep(.16,-.10,liquid-cube); return d;
}
vec3 N(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float box(vec3 d,vec3 n,vec3 u,vec2 s,float f){float k=dot(d,n);if(k<=0.)return 0.;vec3 v=cross(n,u);vec2 q=abs(vec2(dot(d,u),dot(d,v))/k)-s;return smoothstep(f,-f,max(q.x,q.y));}
vec3 env(vec3 d){
 vec3 c;
 if(uK==0){ c=mix(vec3(.012,.013,.016),vec3(.05,.052,.06),smoothstep(-.6,.9,d.y));
  c+=vec3(3.6,3.6,3.7)*(.35+.65*smoothstep(.1,.75,d.y))*box(d,normalize(vec3(-.55,.42,.72)),normalize(vec3(.8,0,.6)),vec2(.38,.62),.07);
  c+=vec3(1.5,1.75,2.4)*box(d,normalize(vec3(1.,.12,.10)),vec3(0,0,1),vec2(.16,1.1),.10);
  c+=vec3(2.3,1.75,1.4)*box(d,normalize(vec3(-.95,.05,-.35)),normalize(vec3(-.35,0,.95)),vec2(.13,1.0),.10);
  c+=vec3(1.3)*box(d,vec3(0,1,0),vec3(1,0,0),vec2(.8,.55),.25);
  c+=vec3(.42,.44,.5)*box(d,normalize(vec3(.25,-.75,.6)),vec3(1,0,0),vec2(.7,.18),.2);
 } else { c=mix(vec3(.10,.10,.115),vec3(.62,.63,.67),smoothstep(-.55,.75,d.y));
  c+=vec3(2.6)*box(d,normalize(vec3(-.5,.55,.68)),normalize(vec3(.8,0,.6)),vec2(.42,.5),.08);
  c+=vec3(1.5,1.6,1.9)*box(d,normalize(vec3(1.,.25,.25)),vec3(0,0,1),vec2(.2,1.0),.10);
  c+=vec3(1.5,1.25,1.05)*box(d,normalize(vec3(-1.,.0,.15)),vec3(0,0,1),vec2(.14,1.0),.12);
  c*=1.-.93*box(d,normalize(vec3(.35,.18,.9)),normalize(vec3(.9,0,-.35)),vec2(.13,2.),.10);
  c*=1.-.85*box(d,normalize(vec3(.0,-.35,.9)),vec3(1,0,0),vec2(2.,.12),.18);
 } return c;}
float ao(vec3 p,vec3 n){float a=0.,k=1.;for(int i=1;i<6;i++){float h=.07*float(i);a+=(h-map(p+n*h))*k;k*=.75;}return clamp(1.-1.25*a,0.,1.);}
bool hit(vec3 ro,vec3 rd,out vec3 p,float mx){float t=.0;for(int i=0;i<150;i++){p=ro+rd*t;float d=map(p);if(d<.0009){return true;}t+=d*.72;if(t>mx)break;}return false;}
vec3 rv(vec3 s){float a=h1(s)*2.*PI,z=h1(s+7.1)*2.-1.,r=sqrt(1.-z*z);return vec3(r*cos(a),r*sin(a),z);}
vec3 shade(vec3 ro,vec3 rd,vec3 p){
 vec3 thr=vec3(1),col=vec3(0);
 for(int b=0;b<4;b++){
  vec3 n=N(p); map(p); float m=gM; float A=ao(p,n); float f=pow(1.-max(dot(n,-rd),0.),5.);
  vec3 chrome=mix(vec3(.93,.94,.97),vec3(1),f); chrome*=mix(vec3(1),.92+.08*cos(6.28*(dot(n,-rd)*1.1+vec3(0.,.33,.67))),.9);
  vec3 F=mix(vec3((uK==0?.020:.035)+.8*f),chrome,m); float ro2=mix(.10,.018,m);
  vec3 up=env(n)*.35; col+=thr*(1.-m)*vec3(.018,.0185,.021)*up*8.*A;
  rd=normalize(reflect(rd,n)+rv(vec3(gl_FragCoord.xy,uS+float(b)*17.))*ro2*h1(vec3(gl_FragCoord.yx,uS+3.)));
  if(dot(rd,n)<0.)rd=reflect(rd,n); thr*=F*mix(1.,A,.55); vec3 q;
  if(!hit(p+n*.004,rd,q,8.)){col+=thr*env(rd);return col;} p=q;
 } return col;}
vec3 tm(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 uv=(gl_FragCoord.xy+uJ-.5*uR)/uR.y; vec3 bg=uK==0?vec3(18,18,19)/255.:vec3(233,233,236)/255.; bg=pow(bg,vec3(2.2));
 float el_=uK==0?.24:.42; vec3 ro=7.6*vec3(0.,sin(el_),cos(el_)),w=normalize(-ro+vec3(uK==0?0.:.0,uK==0?0.:.20,0)),u=normalize(cross(w,vec3(0,1,0))),v=cross(u,w);
 vec3 rd=normalize(uv.x*u+uv.y*v+(uK==0?1.78:1.80)*w),p,c=bg; float e=length(uv);
 if(uK==0){ c+=vec3(.030,.031,.036)*pow(smoothstep(.49,.0,e),2.); }
 else { vec2 q=(uv-vec2(.02,-.30))/vec2(.36,.085); c*=1.-.42*exp(-dot(q,q)*1.3); c=mix(bg,c,smoothstep(.5,.4,e)); }
 if(hit(ro,rd,p,14.)) c=tm(shade(ro,rd,p)*(uK==0?1.0:.95));
 o=vec4(c,1);
}`;
const CP=`#version 300 es
precision highp float;uniform sampler2D t;uniform float n;uniform vec2 uR;out vec4 o;void main(){vec3 c=pow(texture(t,gl_FragCoord.xy/uR).rgb/n,vec3(1./2.2));float d=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5;o=vec4(c+d/255.,1);}`;
const cv=document.createElement('canvas');document.body.append(cv);const g=cv.getContext('webgl2',{preserveDrawingBuffer:true});g.getExtension('EXT_color_buffer_float');g.getExtension('EXT_float_blend');
const P=f=>{const p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);gl_Position=vec4(p,0,1);}'],[g.FRAGMENT_SHADER,f]]){const s0=g.createShader(t);g.shaderSource(s0,s);g.compileShader(s0);if(!g.getShaderParameter(s0,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s0));g.attachShader(p,s0)}g.linkProgram(p);return p};
const A=P(FS),B=P(CP);let tex,fb,sz=0;
window.gpu=()=>{const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)};
window.render=(k,t,size,n,blur=0)=>{if(sz!==size){sz=size;cv.width=cv.height=size;tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,size,size,0,g.RGBA,g.FLOAT,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)}
g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,size,size);g.disable(g.SCISSOR_TEST);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.useProgram(A);const U=x=>g.getUniformLocation(A,x);g.uniform2f(U('uR'),size,size);g.uniform1i(U('uK'),k);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.enable(g.SCISSOR_TEST);const T=4,q=size/T;
for(let i=0;i<n;i++){g.uniform2f(U('uJ'),(i+.5)/n-.5,((i*0.618034)%1)-.5);g.uniform1f(U('uS'),i+1);g.uniform1f(U('uT'),t+blur*(i/n-.5));for(let y=0;y<T;y++)for(let x=0;x<T;x++){g.scissor(x*q,y*q,q,q);g.drawArrays(g.TRIANGLES,0,3)}g.finish()}
g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.bindFramebuffer(g.FRAMEBUFFER,null);g.useProgram(B);g.bindTexture(g.TEXTURE_2D,tex);g.uniform1f(g.getUniformLocation(B,'n'),n);g.uniform2f(g.getUniformLocation(B,'uR'),size,size);g.drawArrays(g.TRIANGLES,0,3);g.finish();return 1};
window.png=()=>cv.toDataURL('image/png');window.cv=cv;
