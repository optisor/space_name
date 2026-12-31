import type { WallWorld } from '../data/walls';

/**
 * What is seen behind the station's walls (station walls design): each world drawn in depth, layer behind layer, from
 * where the eye looks through the wall. One noise picture (`uT`) serves them all, or the shaders would take long to make.
 * `share`: how much of a world has grown over the one before it (`old` 1: of what grows over it).
 */
/** `aAt`: how far round the ring the wall is turned; which way it faces (±1 along z, ±2 along x); and the place on it, m. */
export const VERT = `attribute vec4 aAt; varying vec2 vP; varying vec3 vV;
void main(){ vec3 T=vec3(cos(aAt.x),sin(aAt.x),0.),U=vec3(-sin(aAt.x),cos(aAt.x),0.),N=vec3(0.,0.,aAt.y);
 if(abs(aAt.y)>1.5){ N=-T*sign(aAt.y); T=vec3(0.,0.,1.); }
 vec3 w=position-cameraPosition; vP=aAt.zw; vV=vec3(dot(w,T),dot(w,U),-dot(w,N)); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
/** The ceiling: across is z, into it is up. */
export const VERT_UP = `attribute vec4 aAt; varying vec2 vP; varying vec3 vV;
void main(){ vec3 T=vec3(cos(aAt.x),sin(aAt.x),0.),U=vec3(-sin(aAt.x),cos(aAt.x),0.);
 vec3 w=position-cameraPosition; vP=vec2(aAt.z,position.z); vV=vec3(dot(w,T),w.z,dot(w,U)); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const HEAD = `uniform sampler2D uT; uniform float t,night,dusk,share,old; varying vec2 vP; varying vec3 vV;
vec4 rnd(vec2 i){ return textureLod(uT,(i+.5)/256.,0.); }
float n(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uT,(i+f+.5)/256.,0.).r; }
float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+19.)*.15; }
/** Leaves: two noises turned against each other, or their squares would show. */
float lf(vec2 p){ return n(mat2(.8,.6,-.6,.8)*p)*.5+n(mat2(.6,-.8,.8,.6)*p*1.7+11.)*.5; }
float net(vec2 p){ float a=1.-abs(2.*n(p+vec2(t*.22,t*.13))-1.), b=1.-abs(2.*n(p*1.3-vec2(t*.17,t*.2)+40.)-1.); return pow(a*b,4.); }
/** Leaves out what is another world's now; how near the edge between them is. */
float melt(vec2 p){ float d=.04+.92*smoothstep(.12,.88,n(p*.9)*.6+n(p*2.7+5.)*.28+n(p*9.+31.)*.12); if(old<.5?d>share:d<=share) discard; return share>0.&&share<1.?smoothstep(.035,0.,abs(d-share)):0.; }
vec3 warm(vec3 c){ return mix(c,c*vec3(1.35,.82,.62)+vec3(.07,.02,.02),dusk*.75); }
`;
const VIEW = `vec2 sl=vV.xy/max(vV.z,.04); float sn=length(sl); sl*=min(1.,3.2/max(sn,.001));`;

const REEF = HEAD + `
const vec3 DAYW=vec3(.05,.56,.66), NIGHTW=vec3(.012,.045,.13);
vec3 pal(float h){ return h<.2?vec3(1.,.36,.33):h<.4?vec3(1.,.62,.2):h<.58?vec3(.93,.3,.62):h<.76?vec3(.62,.38,.95):vec3(.98,.86,.4); }
void coral(inout vec3 c,vec2 q,float d,float k,vec3 w){
  float W=1.5; float id=floor(q.x/W); vec4 h=rnd(vec2(id+k*31.,k*7.)); vec2 l=vec2((fract(q.x/W)-.5)*W-(h.y-.5)*.5,q.y-.45+k*.02); float aa=.012+.004*d, m=0.,s=1.,tip=0.;
  vec3 col=pal(h.x);
  if(h.z<.32){ float r=length(l),a=atan(l.x,l.y),R=(.75+.75*h.w)*(.86+.2*n(vec2(a*5.+id,2.))); m=smoothstep(R,R-aa,r)*smoothstep(1.25,1.2,abs(a)); float v=n(vec2(a*16.+n(l*5.)*2.,r*5.)),e=smoothstep(.34,.42,v); m*=max(e,smoothstep(.35,.3,r)); s=.5+.6*r/R; tip=smoothstep(.5,1.,r/R); }
  else if(h.z<.66){ float g=.17,ci=floor(l.x/g),H=(.35+1.15*rnd(vec2(ci+id*9.,k+3.)).x)*(1.-smoothstep(.42,.62,abs((ci+.5)*g))),x=(fract(l.x/g)-.5)*g,rr=.072; float y=l.y-H; float e=y<0.?abs(x):length(vec2(x,y)); m=smoothstep(rr,rr-aa,e)*step(.01,H); s=.45+.65*(1.-abs(x+.02)/rr)+.2*smoothstep(.5,0.,-y); tip=smoothstep(.22,0.,-y); s*=1.-.6*smoothstep(.045,.02,length(vec2(x,(y-.03)*2.))); }
  else if(h.z<.84){ float R=.5+.45*h.w,r=length(l*vec2(1.,1.25)); m=smoothstep(R,R-aa,r); float v=sin(n(l*7.+id)*26.); s=(.5+.6*l.y/R)*(.72+.28*v); tip=smoothstep(.2,1.,v)*.55; }
  else { float g=.2,ci=floor(l.x/g); vec4 z=rnd(vec2(ci+id*5.,k+11.)); float H=1.2+2.3*z.x,x=(fract(l.x/g)-.5)*g+sin(l.y*2.2+t*.9+z.y*6.)*.055*l.y; float wd=.028+.03*abs(sin(l.y*9.+z.z*6.)); m=smoothstep(wd,wd-aa,abs(x))*step(l.y,H)*step(abs((ci+.5)*g),.62); col=mix(vec3(.1,.5,.25),vec3(.55,.72,.2),z.z); s=.45+.3*l.y; tip=.35*smoothstep(H-.5,H,l.y); }
  vec3 day=col*s*(.75+.7*net(q*1.6)), nt=col*s*vec3(.05,.09,.2)+mix(vec3(.1,1.,.95),mix(vec3(1.,.25,.9),col,.4),step(.5,h.y))*tip*1.05;
  c=mix(c,mix(mix(day,nt,night),w,1.-exp(-d*.17)),m);
}
void shoal(inout vec3 c,vec2 q,float d,float k,vec3 w){
  float dir=k>.5?-1.:1.; q.x-=dir*t*(.5+.25*k); q.y+=.12*sin(q.x*.9+t*.5); vec2 g=vec2(.58,.27); q.x+=.37*sin(floor(q.y/g.y)*2.4+k); vec2 i=floor(q/g); vec4 h=rnd(i+k*53.); if(n((i*g)*vec2(.42,.75)+k*9.)<.62||h.x<.3) return;
  vec2 l=(fract(q/g)-.5)*g+(h.yz-.5)*vec2(.24,.13); l.x*=dir; l*=1.+.7*h.w; l.y+=sin(t*8.+h.w*6.+l.x*9.)*.008; float b=length(l*vec2(1.,2.5))-.13, tl=max(abs(l.y)-(-l.x-.09)*.75,-l.x-.21); float m=smoothstep(.012,0.,min(b,tl));
  vec3 col=(h.w<.4?vec3(1.,.75,.15):h.w<.7?vec3(.25,.55,1.):vec3(1.,.45,.35))*(.65+3.*l.y)+smoothstep(.02,.0,abs(l.x-.03))*.5; c=mix(c,mix(mix(col,col*.12+vec3(0.,.35,.5)*smoothstep(.03,.0,abs(l.y)),night),w,1.-exp(-d*.17)),m);
}
void main(){ float rim=melt(vP); ${VIEW}
  vec2 f=vP+sl*7.; float up=clamp(f.y*.13+.35,0.,1.); vec3 w=mix(mix(vec3(.01,.27,.42),vec3(.32,.88,.9),up),mix(vec3(.004,.02,.07),vec3(.02,.13,.3),up),night), c=w;
  float ry=pow(n(vec2(f.x*.42+f.y*.16,t*.12)),3.)*1.5+pow(n(vec2(f.x*1.1+f.y*.3,t*.2+9.)),4.); c+=ry*up*mix(vec3(.5,.62,.5),vec3(.05,.12,.25),night);
  if(sl.y<-.01){ float d=(vP.y-.4)/-sl.y; if(d<16.){ vec2 g=vec2(vP.x+sl.x*d,d); vec3 sd=mix(vec3(.93,.85,.62)*(.6+.9*net(g*1.1)),vec3(.03,.07,.15)+vec3(0.,.35,.4)*pow(n(g*7.),9.)*3.,night); c=mix(c,mix(sd,w,1.-exp(-d*.2)),smoothstep(16.,9.,d)); } }
  coral(c,vP+sl*6.,6.,4.,w); shoal(c,vP+sl*4.6,4.6,1.,w); coral(c,vP+sl*3.4,3.4,3.,w); coral(c,vP+sl*1.9,1.9,2.,w); shoal(c,vP+sl*1.1,1.1,0.,w); coral(c,vP+sl*.55,.55,1.,w);
  vec2 b=vP+sl*.8; b.y-=t*.3; vec2 bi=floor(b*2.); vec4 h=rnd(bi+90.); float br=length(fract(b*2.)-.3-h.xy*.4); c+=step(.86,h.z)*smoothstep(.07,.05,br)*smoothstep(.02,.06,br)*mix(vec3(.6),vec3(.1,.9,1.),night);
  vec2 p=vP+sl*2.4+vec2(sin(t*.1),t*.05); vec4 z=rnd(floor(p*4.)+17.); c+=night*step(.72,z.x)*smoothstep(.09,0.,length(fract(p*4.)-.5+(z.yz-.5)*.6))*(.5+.5*sin(t*1.5+z.w*20.))*vec3(.2,1.,.9);
  gl_FragColor=vec4(warm(c)+rim*vec3(.75,.95,1.),1.); }`;

const WOOD = HEAD + `
void trees(inout vec3 c,vec2 q,float d,float k,vec3 w){
  float W=1.1+k*.42,id=floor(q.x/W); vec4 h=rnd(vec2(id+k*37.,k*5.+2.)); float fog=1.-exp(-d*.16),aa=.012+.004*d;
  float r=(.1+.2*h.y)*(1.+.9*exp(-max(q.y-.3,0.)*2.4))+.03*n(vec2(q.y*2.,id)),x=(fract(q.x/W)-.5)*W-(h.x-.5)*.4+.1*sin(q.y*.8+h.w*6.);
  if(h.z<.86){ float m=smoothstep(r,r-aa,abs(x)),b=n(vec2(x*22.+id,q.y*2.4)),mo=smoothstep(.45,.75,n(q*3.+k)+.35-q.y*.13); vec3 col=mix(mix(vec3(.3,.19,.11),vec3(.56,.4,.25),b),vec3(.3,.5,.12),mo)*(.62-.7*x/r*.6);
    vec3 nt=col*vec3(.08,.13,.22)+vec3(.05,.45,.5)*mo*b*.5; c=mix(c,mix(mix(col,nt,night),w,fog),m); }
  float le=fb(q*vec2(1.3,1.7)+k*13.)+.12*n(q*9.+t*.25)+(q.y-3.15-.25*k)*.34; float m=smoothstep(.56,.56+aa*2.,le); vec3 g=mix(vec3(.13,.36,.08),vec3(.62,.8,.2),smoothstep(.2,.8,lf(q*7.+k*3.))*.85+.15*sin(t*.4+q.x)); c=mix(c,mix(mix(g,g*vec3(.03,.1,.18),night),w,fog),m);
  float fx=q.x*3.2+k*9.,fi=floor(fx); float fh=.62+.5*n(vec2(q.x*1.3+k*9.,3.)),fr=abs(fract(fx+.18*sin(t*.7+fi))-.5); float fm=smoothstep(aa*2.,0.,q.y-fh+fr*.75-.16*abs(sin(q.y*26.+fi))); vec3 fc=mix(vec3(.1,.32,.09),vec3(.42,.68,.18),clamp(q.y-.2+.3*n(vec2(fi,k)),0.,1.)); c=mix(c,mix(mix(fc,fc*vec3(.03,.12,.17),night),w,fog),fm);
  float mx=q.x/.8,mi=floor(mx); vec4 z=rnd(vec2(mi+k*23.,k+71.)); if(z.x>.5){ vec2 l=vec2((fract(mx)-.5)*.8,q.y-(.62+.42*z.y)); float R=.1+.13*z.z; vec2 e=l/vec2(R,R*.62); float cap=smoothstep(1.,.9,length(e))*step(-.02,l.y),st=smoothstep(R*.2,R*.2-aa,abs(l.x))*step(l.y,0.); vec3 mc=z.w<.5?vec3(.95,.3,.2):vec3(.98,.75,.35),gc=z.w<.5?vec3(.1,.95,1.):vec3(1.,.45,.9);
    vec3 cc=mix(mc*(.6+.5*e.y)+.5*step(.78,n(l*22.+mi)),gc*(.55+.7*e.y),night); c=mix(c,mix(cc,w,fog*(1.-.5*night)),cap); c=mix(c,mix(mix(vec3(.9,.85,.7),gc*.5,night),w,fog),st); c+=night*gc*.22*exp(-dot(l,l)*14.)*(1.-fog); }
}
void fly(inout vec3 c,vec2 q,float k){ q+=vec2(sin(t*.23+k),cos(t*.31+k*2.))*.4; vec2 i=floor(q*1.3); vec4 z=rnd(i+k*61.); vec2 l=fract(q*1.3)-.5+(z.xy-.5)*.6+.12*vec2(sin(t+z.z*9.),cos(t*1.3+z.w*9.)); float p=max(0.,sin(t*1.4+z.w*30.)); c+=step(.4,z.z)*night*p*(exp(-dot(l,l)*900.)*1.6+exp(-dot(l,l)*70.)*.3)*vec3(1.,.92,.35); }
void main(){ float rim=melt(vP); ${VIEW}
  vec2 f=vP+sl*11.; float up=clamp(f.y*.09+.3,0.,1.); vec3 w=mix(mix(vec3(.5,.66,.28),vec3(.98,.95,.62),up),mix(vec3(.012,.05,.09),vec3(.05,.17,.27),up),night), c=w;
  vec2 mo=f*.12-vec2(floor(f.x*.12/3.)*3.+1.5,.62); c+=night*(smoothstep(.2,.185,length(mo))*vec3(.75,.85,.9)+exp(-dot(mo,mo)*7.)*vec3(.12,.25,.32));
  if(sl.y<-.01){ float d=(vP.y-.35)/-sl.y; if(d<22.){ vec2 g=vec2(vP.x+sl.x*d,d); vec3 gd=mix(vec3(.24,.42,.1),vec3(.75,.8,.25),smoothstep(.45,.75,fb(g*.9))); c=mix(c,mix(mix(gd,gd*vec3(.04,.12,.18),night),w,1.-exp(-d*.16)),smoothstep(22.,12.,d)); } }
  trees(c,vP+sl*9.,9.,4.,w); trees(c,vP+sl*5.6,5.6,3.,w); fly(c,vP+sl*4.4,3.);
  float sh=pow(n(vec2((f.x*.8+f.y*1.1)*.55,t*.06)),3.); c+=sh*mix(vec3(.62,.55,.22),vec3(.03,.1,.14),night);
  trees(c,vP+sl*3.,3.,2.,w); fly(c,vP+sl*2.,2.); trees(c,vP+sl*1.1,1.1,1.,w); fly(c,vP+sl*.4,1.);
  gl_FragColor=vec4(warm(c)+rim*vec3(.75,.95,1.),1.); }`;

const SKY = HEAD + `
vec3 sky(vec2 f){ float y=clamp(f.y*.02+.32,0.,1.); vec3 d=mix(vec3(1.,.8,.62),mix(vec3(.5,.78,.98),vec3(.13,.42,.86),y),smoothstep(0.,.5,y)); return mix(d,mix(vec3(.08,.06,.2),vec3(.01,.015,.06),y),night); }
void cloud(inout vec3 c,vec2 q,float d,float k){
  vec2 p=q/(1.4+d*.32); p.x+=t*(.02+.012*k)+k*17.; float base=(1.05-q.y)/(1.+d*.16), top=fb(vec2(p.x*.9,k*5.))*1.9-.75+.34*fb(p*2.6+t*.02)+.16*fb(p*7.5-t*.015), m=smoothstep(-.01,.05+.02*k,base+top), lit=smoothstep(.85,0.,base+top)*.7+.55*(fb(p*4.2+3.)-.3);
  vec3 day=mix(vec3(.72,.64,.85),vec3(1.,.97,.93),clamp(lit,0.,1.)), nt=mix(vec3(.03,.03,.1),vec3(.22,.3,.5),lit*lit); c=mix(c,mix(mix(day,nt,night),sky(vec2(q.x,8.)),1.-exp(-d*.018)),m*.97); }
void isle(inout vec3 c,vec2 q,float d,float k){
  float W=6.5+k*3.; q.x+=t*.05*k; float id=floor(q.x/W); vec4 h=rnd(vec2(id+k*19.,k+41.)); if(h.x<.2) return; float S=.9+k*.5+.5*h.y; vec2 l=vec2((fract(q.x/W)-.5)*W-(h.z-.5)*2.,q.y-(1.7+k*.75+h.w)-.12*sin(t*.4+h.x*9.))/S; float aa=.01+.002*d,fog=1.-exp(-d*.03);
  float low=-1.05*(1.-abs(l.x))*(.55+.75*n(vec2(l.x*5.+id,1.))), rk=smoothstep(aa,-aa,abs(l.x)-1.)*step(low,l.y)*step(l.y,0.); float b=n(vec2(l.x*9.,l.y*3.)+id); vec3 r=mix(vec3(.48,.34,.32),vec3(.86,.66,.52),b)*(.75+.35*l.x);
  c=mix(c,mix(mix(r,r*vec3(.08,.1,.24),night),sky(q),fog),rk);
  float hl=.12+.36*n(vec2(l.x*3.+id,8.))*(1.-l.x*l.x)+.12*n(vec2(l.x*17.,id)); float g=step(abs(l.x),1.03)*step(-.07-.06*n(vec2(l.x*14.,4.)),l.y)*smoothstep(aa,-aa,l.y-hl*(1.-pow(abs(l.x),4.))); vec3 gc=mix(vec3(.18,.45,.18),vec3(.62,.8,.28),l.y*2.5+.3*n(l*15.)); c=mix(c,mix(mix(gc,gc*vec3(.05,.1,.22),night),sky(q),fog),g);
  float tx=l.x-(h.z-.5)*.7,tw=smoothstep(.07,.07-aa,abs(tx))*step(0.,l.y)*step(l.y,.72)+smoothstep(.12,.12-aa,abs(tx)+(l.y-.72)*.42)*step(.72,l.y); c=mix(c,mix(mix(l.y>.72?vec3(.88,.36,.28):vec3(.97,.93,.85),vec3(.06,.07,.16),night),sky(q),fog),min(tw,1.)); vec2 wn=fract(vec2(tx*9.+.5,l.y*7.))-.5; c+=step(abs(tx),.055)*step(.12,l.y)*step(l.y,.68)*smoothstep(.3,.2,max(abs(wn.x),abs(wn.y)))*night*vec3(1.,.72,.3);
  float fx=l.x+.45*sign(h.y-.5); float wf=smoothstep(.05,.03,abs(fx+.01*sin(l.y*20.+t*3.)))*step(l.y,.06)*step(-2.2,l.y)*smoothstep(-2.2,-.4,l.y); c=mix(c,mix(vec3(.95,.99,1.),vec3(.3,.85,1.),night),wf*(.5+.5*n(vec2(l.x*40.,l.y*5.+t*4.)))); }
void main(){ float rim=melt(vP); ${VIEW}
  vec2 f=vP+sl*30.; vec3 c=sky(f); vec2 su=f*.05-vec2(floor(f.x*.05/4.)*4.+2.,.55); c+=(1.-night)*(smoothstep(.17,.155,length(su))*vec3(.5,.4,.2)+exp(-dot(su,su)*3.5)*vec3(.4,.26,.1)); 
  vec2 sp=f*.55; vec4 z=rnd(floor(sp)); c+=night*step(.55,z.x)*smoothstep(.13*z.y+.03,0.,length(fract(sp)-.5+(z.zw-.5)*.7))*(.6+.4*sin(t*2.+z.y*40.));
  if(night>.01){ for(int i=0;i<3;i++){ float k=float(i),ax=f.x*.07+k*3.1+.9*n(vec2(f.x*.06+t*.05,k*9.+t*.04)),ln=pow(1.-abs(2.*n(vec2(ax*1.6+f.y*.012,k+t*.05))-1.),5.),y=f.y*.05-.1-.2*k; float a=ln*smoothstep(-.1,.25,y)*exp(-max(y,0.)*1.7)*(.6+.5*n(vec2(f.x*1.7,t*.6+k))); c+=night*a*mix(vec3(.1,1.,.55),vec3(.8,.2,1.),clamp(y*.9+.15*k,0.,1.))*1.15; } }
  cloud(c,vP+sl*26.,26.,4.); isle(c,vP+sl*15.,15.,2.); cloud(c,vP+sl*11.,11.,3.); isle(c,vP+sl*6.,6.,.8); cloud(c,vP+sl*4.,4.,2.); cloud(c,vP+sl*1.2,1.2,1.);
  gl_FragColor=vec4(warm(c)+rim*vec3(.75,.95,1.),1.); }`;

// The ceiling over the street.
const REEF_UP = HEAD + `void main(){ float rim=melt(vP); vec2 s=vV.xy/max(vV.z,.04); s*=min(1.,3./max(length(s),.001)); vec2 p=vP+s*1.2; float a=net(p*.8)+.6*net(p*1.7+5.),b=n(p*.5+t*.1); vec3 d=mix(vec3(.1,.58,.72),vec3(.55,.95,.95),b)+a*1.3,g=mix(vec3(.01,.05,.16),vec3(.03,.18,.36),b)+a*vec3(.15,.5,.7); gl_FragColor=vec4(warm(mix(d,g,night))+rim*vec3(.75,.95,1.),1.); }`;
const WOOD_UP = HEAD + `void main(){ float rim=melt(vP); vec2 s=vV.xy/max(vV.z,.04); s*=min(1.,3./max(length(s),.001)); vec3 c=mix(vec3(.93,.97,.72),vec3(.03,.1,.2),night); vec2 z=vP+s*6.; vec4 h=rnd(floor(z*1.5)+3.); c+=night*step(.6,h.x)*smoothstep(.09,0.,length(fract(z*1.5)-.5+(h.yz-.5)*.6));
 for(int i=0;i<3;i++){ float k=float(i); vec2 p=vP+s*(3.-k*1.2)+.05*sin(t*.5+k+vP.yx*2.); float l=fb(p*(1.1+k*.25)+k*21.)+.16*n(p*8.); vec3 g=mix(vec3(.16,.4,.08),vec3(.66,.86,.24),smoothstep(.2,.8,lf(p*6.+k))*(1.-.2*k)); c=mix(c,mix(g,g*vec3(.04,.12,.2),night),smoothstep(.57,.61,l)); } gl_FragColor=vec4(warm(c)+rim*vec3(.75,.95,1.),1.); }`;
const SKY_UP = HEAD + `void main(){ float rim=melt(vP); vec2 s=vV.xy/max(vV.z,.04); s*=min(1.,3./max(length(s),.001)); vec2 p=vP+s*9.; vec3 c=mix(vec3(.2,.5,.9),vec3(.012,.018,.07),night); vec4 z=rnd(floor(p*1.1)); c+=night*step(.5,z.x)*smoothstep(.1*z.y+.03,0.,length(fract(p*1.1)-.5+(z.zw-.5)*.7)); float l=pow(1.-abs(2.*n(vec2(p.x*.09+n(p*.2)*.5,p.y*.25+t*.05))-1.),5.); c+=night*l*vec3(.1,.8,.6); vec2 q=vP*.35+s*1.4+t*.03; float m=smoothstep(.5,.72,fb(q)); c=mix(c,mix(mix(vec3(.8,.78,.92),vec3(1.),fb(q*2.+3.)),vec3(.07,.09,.2),night),m); gl_FragColor=vec4(warm(c)+rim*vec3(.75,.95,1.),1.); }`;
/** The pictures are painted in the colours of a screen; the station is drawn in light, and comes to the screen last (`look/picture.ts`). */
export const inLight = (shader: string, k = 1): string => `${shader.slice(0, shader.lastIndexOf('}'))} gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2))*${k.toFixed(2)}; }`;
export const SCENES: Readonly<Record<WallWorld, readonly [wall: string, ceiling: string]>> = { reef: [inLight(REEF), inLight(REEF_UP)], forest: [inLight(WOOD), inLight(WOOD_UP)], sky: [inLight(SKY), inLight(SKY_UP)] };

// The theme's light on the floor of the street, added to it.
const DOWN = HEAD + `void main(){ float rim=melt(vP); vec2 p=vP; float e=1.-smoothstep(2.6,4.,abs(p.y-MIDZ)); vec3 c=vec3(0.); #X gl_FragColor=vec4(warm(max(c,0.))+rim*vec3(.12,.16,.18),1.); }`;
export const FLOORS: Readonly<Record<WallWorld, string>> = {
  reef: inLight(DOWN.replace('#X', 'c=net(p*.9)*mix(vec3(.3,.42,.4),vec3(.03,.2,.32),night)*1.2+mix(vec3(-.0,.05,.06),vec3(0.,.02,.05),night);'), 1.4),
  forest: inLight(DOWN.replace('#X', 'float l=smoothstep(.5,.66,fb(p*.8+.12*sin(t*.3+p.yx)))*(.6+.4*n(p*3.)); c=l*mix(vec3(.4,.36,.14),vec3(.02,.09,.12),night)+night*vec3(0.,.02,.02);'), 1.4),
  sky: inLight(DOWN.replace('#X', 'float l=smoothstep(.35,.7,fb(p*.3+t*.02)),a=pow(1.-abs(2.*n(vec2(p.x*.16+n(p*.3)*.6,p.y*.2+t*.05))-1.),3.); c=mix(l*vec3(.2,.17,.12),a*vec3(.03,.24,.2)+(1.-a)*vec3(.05,.02,.1),night);'), 1.4),
};
