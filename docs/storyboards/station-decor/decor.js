"use strict";(()=>{var Fh=0,Lc=1,zh=2;var Dc=1,Bh=2,Yn=3,oi=0,qt=1,Ut=2,pi=0,ir=1,ro=2,Nc=3,Uc=4,Hh=5,Pi=100,Gh=101,Vh=102,Wh=103,Xh=104,qh=200,Yh=201,Kh=202,Zh=203,ta=204,na=205,$h=206,Jh=207,jh=208,Qh=209,ed=210,td=211,nd=212,id=213,rd=214,Ra=0,Ca=1,Ia=2,rr=3,Pa=4,ka=5,La=6,Da=7,Na=0,sd=1,od=2,mi=0,ad=1,ld=2,cd=3,ud=4,hd=5,dd=6,fd=7;var Oc=300,cr=301,ur=302,Kr=303,Ua=304,so=306,ki=1e3,Ii=1001,ia=1002,fn=1003,pd=1004;var oo=1005;var tn=1006,Oa=1007;var Oi=1008;var Kn=1009,Fc=1010,zc=1011,Zr=1012,Fa=1013,Fi=1014,Fn=1015,$r=1016,za=1017,Ba=1018,hr=1020,Bc=35902,Hc=1021,Gc=1022,An=1023,Vc=1024,Wc=1025,nr=1026,sr=1027,Ha=1028,Ga=1029,Xc=1030,Va=1031;var Wa=1033,ao=33776,lo=33777,co=33778,uo=33779,Xa=35840,qa=35841,Ya=35842,Ka=35843,Za=36196,$a=37492,Ja=37496,ja=37808,Qa=37809,el=37810,tl=37811,nl=37812,il=37813,rl=37814,sl=37815,ol=37816,al=37817,ll=37818,cl=37819,ul=37820,hl=37821,ho=36492,dl=36494,fl=36495,qc=36283,pl=36284,ml=36285,gl=36286;var ws=2300,ra=2301,ea=2302,Mc=2400,Sc=2401,Ec=2402;var md=3200,gd=3201;var xl=0,xd=1,gi="",At="srgb",ai="srgb-linear",Ts="linear",ht="srgb";var tr=7680;var wc=519,yd=512,bd=513,vd=514,Yc=515,_d=516,Md=517,Sd=518,Ed=519,Tc=35044;var Kc="300 es",Gn=2e3,As=2001,li=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){if(this._listeners===void 0)return!1;let n=this._listeners;return n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){if(this._listeners===void 0)return;let r=this._listeners[e];if(r!==void 0){let s=r.indexOf(t);s!==-1&&r.splice(s,1)}}dispatchEvent(e){if(this._listeners===void 0)return;let n=this._listeners[e.type];if(n!==void 0){e.target=this;let r=n.slice(0);for(let s=0,o=r.length;s<o;s++)r[s].call(this,e);e.target=null}}},Kt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var $l=Math.PI/180,sa=180/Math.PI;function Jr(){let i=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Kt[i&255]+Kt[i>>8&255]+Kt[i>>16&255]+Kt[i>>24&255]+"-"+Kt[e&255]+Kt[e>>8&255]+"-"+Kt[e>>16&15|64]+Kt[e>>24&255]+"-"+Kt[t&63|128]+Kt[t>>8&255]+"-"+Kt[t>>16&255]+Kt[t>>24&255]+Kt[n&255]+Kt[n>>8&255]+Kt[n>>16&255]+Kt[n>>24&255]).toLowerCase()}function qe(i,e,t){return Math.max(e,Math.min(t,i))}function xp(i,e){return(i%e+e)%e}function Jl(i,e,t){return(1-t)*i+t*e}function gs(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("Invalid component type.")}}function dn(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return Math.round(i*4294967295);case Uint16Array:return Math.round(i*65535);case Uint8Array:return Math.round(i*255);case Int32Array:return Math.round(i*2147483647);case Int16Array:return Math.round(i*32767);case Int8Array:return Math.round(i*127);default:throw new Error("Invalid component type.")}}var j=class i{constructor(e=0,t=0){i.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=qe(this.x,e.x,t.x),this.y=qe(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=qe(this.x,e,t),this.y=qe(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(qe(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(qe(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),s=this.x-e.x,o=this.y-e.y;return this.x=s*n-o*r+e.x,this.y=s*r+o*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Ge=class i{constructor(e,t,n,r,s,o,a,l,c){i.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,s,o,a,l,c)}set(e,t,n,r,s,o,a,l,c){let h=this.elements;return h[0]=e,h[1]=r,h[2]=a,h[3]=t,h[4]=s,h[5]=l,h[6]=n,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,s=this.elements,o=n[0],a=n[3],l=n[6],c=n[1],h=n[4],u=n[7],d=n[2],f=n[5],m=n[8],g=r[0],x=r[3],p=r[6],y=r[1],v=r[4],b=r[7],A=r[2],w=r[5],C=r[8];return s[0]=o*g+a*y+l*A,s[3]=o*x+a*v+l*w,s[6]=o*p+a*b+l*C,s[1]=c*g+h*y+u*A,s[4]=c*x+h*v+u*w,s[7]=c*p+h*b+u*C,s[2]=d*g+f*y+m*A,s[5]=d*x+f*v+m*w,s[8]=d*p+f*b+m*C,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],s=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return t*o*h-t*a*c-n*s*h+n*a*l+r*s*c-r*o*l}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],s=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=h*o-a*c,d=a*l-h*s,f=c*s-o*l,m=t*u+n*d+r*f;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let g=1/m;return e[0]=u*g,e[1]=(r*c-h*n)*g,e[2]=(a*n-r*o)*g,e[3]=d*g,e[4]=(h*t-r*l)*g,e[5]=(r*s-a*t)*g,e[6]=f*g,e[7]=(n*l-c*t)*g,e[8]=(o*t-n*s)*g,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,s,o,a){let l=Math.cos(s),c=Math.sin(s);return this.set(n*l,n*c,-n*(l*o+c*a)+o+e,-r*c,r*l,-r*(-c*o+l*a)+a+t,0,0,1),this}scale(e,t){return this.premultiply(jl.makeScale(e,t)),this}rotate(e){return this.premultiply(jl.makeRotation(-e)),this}translate(e,t){return this.premultiply(jl.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let r=0;r<9;r++)if(t[r]!==n[r])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},jl=new Ge;function Zc(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}function Rs(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function wd(){let i=Rs("canvas");return i.style.display="block",i}var hh={};function dr(i){i in hh||(hh[i]=!0,console.warn(i))}function Td(i,e,t){return new Promise(function(n,r){function s(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:r();break;case i.TIMEOUT_EXPIRED:setTimeout(s,t);break;default:n()}}setTimeout(s,t)})}function Ad(i){let e=i.elements;e[2]=.5*e[2]+.5*e[3],e[6]=.5*e[6]+.5*e[7],e[10]=.5*e[10]+.5*e[11],e[14]=.5*e[14]+.5*e[15]}function Rd(i){let e=i.elements;e[11]===-1?(e[10]=-e[10]-1,e[14]=-e[14]):(e[10]=-e[10],e[14]=-e[14]+1)}var dh=new Ge().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),fh=new Ge().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function yp(){let i={enabled:!0,workingColorSpace:ai,spaces:{},convert:function(r,s,o){return this.enabled===!1||s===o||!s||!o||(this.spaces[s].transfer===ht&&(r.r=ri(r.r),r.g=ri(r.g),r.b=ri(r.b)),this.spaces[s].primaries!==this.spaces[o].primaries&&(r.applyMatrix3(this.spaces[s].toXYZ),r.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===ht&&(r.r=zr(r.r),r.g=zr(r.g),r.b=zr(r.b))),r},fromWorkingColorSpace:function(r,s){return this.convert(r,this.workingColorSpace,s)},toWorkingColorSpace:function(r,s){return this.convert(r,s,this.workingColorSpace)},getPrimaries:function(r){return this.spaces[r].primaries},getTransfer:function(r){return r===gi?Ts:this.spaces[r].transfer},getLuminanceCoefficients:function(r,s=this.workingColorSpace){return r.fromArray(this.spaces[s].luminanceCoefficients)},define:function(r){Object.assign(this.spaces,r)},_getMatrix:function(r,s,o){return r.copy(this.spaces[s].toXYZ).multiply(this.spaces[o].fromXYZ)},_getDrawingBufferColorSpace:function(r){return this.spaces[r].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(r=this.workingColorSpace){return this.spaces[r].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[ai]:{primaries:e,whitePoint:n,transfer:Ts,toXYZ:dh,fromXYZ:fh,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:At},outputColorSpaceConfig:{drawingBufferColorSpace:At}},[At]:{primaries:e,whitePoint:n,transfer:ht,toXYZ:dh,fromXYZ:fh,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:At}}}),i}var et=yp();function ri(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function zr(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var wr,oa=class{static getDataURL(e){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let t;if(e instanceof HTMLCanvasElement)t=e;else{wr===void 0&&(wr=Rs("canvas")),wr.width=e.width,wr.height=e.height;let n=wr.getContext("2d");e instanceof ImageData?n.putImageData(e,0,0):n.drawImage(e,0,0,e.width,e.height),t=wr}return t.width>2048||t.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",e),t.toDataURL("image/jpeg",.6)):t.toDataURL("image/png")}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Rs("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),s=r.data;for(let o=0;o<s.length;o++)s[o]=ri(s[o]/255)*255;return n.putImageData(r,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(ri(t[n]/255)*255):t[n]=ri(t[n]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},bp=0,Cs=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:bp++}),this.uuid=Jr(),this.data=e,this.dataReady=!0,this.version=0}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},r=this.data;if(r!==null){let s;if(Array.isArray(r)){s=[];for(let o=0,a=r.length;o<a;o++)r[o].isDataTexture?s.push(Ql(r[o].image)):s.push(Ql(r[o]))}else s=Ql(r);n.url=s}return t||(e.images[this.uuid]=n),n}};function Ql(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?oa.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var vp=0,nn=class i extends li{constructor(e=i.DEFAULT_IMAGE,t=i.DEFAULT_MAPPING,n=Ii,r=Ii,s=tn,o=Oi,a=An,l=Kn,c=i.DEFAULT_ANISOTROPY,h=gi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:vp++}),this.uuid=Jr(),this.name="",this.source=new Cs(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=r,this.magFilter=s,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new j(0,0),this.repeat=new j(1,1),this.center=new j(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ge,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.version=0,this.onUpdate=null,this.isRenderTargetTexture=!1,this.pmremVersion=0}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Oc)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case ki:e.x=e.x-Math.floor(e.x);break;case Ii:e.x=e.x<0?0:1;break;case ia:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case ki:e.y=e.y-Math.floor(e.y);break;case Ii:e.y=e.y<0?0:1;break;case ia:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};nn.DEFAULT_IMAGE=null;nn.DEFAULT_MAPPING=Oc;nn.DEFAULT_ANISOTROPY=1;var Mt=class i{constructor(e=0,t=0,n=0,r=1){i.prototype.isVector4=!0,this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,s=this.w,o=e.elements;return this.x=o[0]*t+o[4]*n+o[8]*r+o[12]*s,this.y=o[1]*t+o[5]*n+o[9]*r+o[13]*s,this.z=o[2]*t+o[6]*n+o[10]*r+o[14]*s,this.w=o[3]*t+o[7]*n+o[11]*r+o[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,s,l=e.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],m=l[9],g=l[2],x=l[6],p=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-g)<.01&&Math.abs(m-x)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+g)<.1&&Math.abs(m+x)<.1&&Math.abs(c+f+p-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let v=(c+1)/2,b=(f+1)/2,A=(p+1)/2,w=(h+d)/4,C=(u+g)/4,I=(m+x)/4;return v>b&&v>A?v<.01?(n=0,r=.707106781,s=.707106781):(n=Math.sqrt(v),r=w/n,s=C/n):b>A?b<.01?(n=.707106781,r=0,s=.707106781):(r=Math.sqrt(b),n=w/r,s=I/r):A<.01?(n=.707106781,r=.707106781,s=0):(s=Math.sqrt(A),n=C/s,r=I/s),this.set(n,r,s,t),this}let y=Math.sqrt((x-m)*(x-m)+(u-g)*(u-g)+(d-h)*(d-h));return Math.abs(y)<.001&&(y=1),this.x=(x-m)/y,this.y=(u-g)/y,this.z=(d-h)/y,this.w=Math.acos((c+f+p-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=qe(this.x,e.x,t.x),this.y=qe(this.y,e.y,t.y),this.z=qe(this.z,e.z,t.z),this.w=qe(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=qe(this.x,e,t),this.y=qe(this.y,e,t),this.z=qe(this.z,e,t),this.w=qe(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(qe(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},aa=class extends li{constructor(e=1,t=1,n={}){super(),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=1,this.scissor=new Mt(0,0,e,t),this.scissorTest=!1,this.viewport=new Mt(0,0,e,t);let r={width:e,height:t,depth:1};n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:tn,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1},n);let s=new nn(r,n.mapping,n.wrapS,n.wrapT,n.magFilter,n.minFilter,n.format,n.type,n.anisotropy,n.colorSpace);s.flipY=!1,s.generateMipmaps=n.generateMipmaps,s.internalFormat=n.internalFormat,this.textures=[];let o=n.count;for(let a=0;a<o;a++)this.textures[a]=s.clone(),this.textures[a].isRenderTargetTexture=!0;this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.depthTexture=n.depthTexture,this.samples=n.samples}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,s=this.textures.length;r<s;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let n=0,r=e.textures.length;n<r;n++)this.textures[n]=e.textures[n].clone(),this.textures[n].isRenderTargetTexture=!0;let t=Object.assign({},e.texture.image);return this.texture.source=new Cs(t),this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},Vn=class extends aa{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Is=class extends nn{constructor(e=null,t=1,n=1,r=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=fn,this.minFilter=fn,this.wrapR=Ii,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var la=class extends nn{constructor(e=null,t=1,n=1,r=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:r},this.magFilter=fn,this.minFilter=fn,this.wrapR=Ii,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Dt=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,s,o,a){let l=n[r+0],c=n[r+1],h=n[r+2],u=n[r+3],d=s[o+0],f=s[o+1],m=s[o+2],g=s[o+3];if(a===0){e[t+0]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u;return}if(a===1){e[t+0]=d,e[t+1]=f,e[t+2]=m,e[t+3]=g;return}if(u!==g||l!==d||c!==f||h!==m){let x=1-a,p=l*d+c*f+h*m+u*g,y=p>=0?1:-1,v=1-p*p;if(v>Number.EPSILON){let A=Math.sqrt(v),w=Math.atan2(A,p*y);x=Math.sin(x*w)/A,a=Math.sin(a*w)/A}let b=a*y;if(l=l*x+d*b,c=c*x+f*b,h=h*x+m*b,u=u*x+g*b,x===1-a){let A=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=A,c*=A,h*=A,u*=A}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,s,o){let a=n[r],l=n[r+1],c=n[r+2],h=n[r+3],u=s[o],d=s[o+1],f=s[o+2],m=s[o+3];return e[t]=a*m+h*u+l*f-c*d,e[t+1]=l*m+h*d+c*u-a*f,e[t+2]=c*m+h*f+a*d-l*u,e[t+3]=h*m-a*u-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,s=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(n/2),h=a(r/2),u=a(s/2),d=l(n/2),f=l(r/2),m=l(s/2);switch(o){case"XYZ":this._x=d*h*u+c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u-d*f*m;break;case"YXZ":this._x=d*h*u+c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u+d*f*m;break;case"ZXY":this._x=d*h*u-c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u-d*f*m;break;case"ZYX":this._x=d*h*u-c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u+d*f*m;break;case"YZX":this._x=d*h*u+c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u-d*f*m;break;case"XZY":this._x=d*h*u-c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u+d*f*m;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],s=t[8],o=t[1],a=t[5],l=t[9],c=t[2],h=t[6],u=t[10],d=n+a+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(s-c)*f,this._z=(o-r)*f}else if(n>a&&n>u){let f=2*Math.sqrt(1+n-a-u);this._w=(h-l)/f,this._x=.25*f,this._y=(r+o)/f,this._z=(s+c)/f}else if(a>u){let f=2*Math.sqrt(1+a-n-u);this._w=(s-c)/f,this._x=(r+o)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+u-n-a);this._w=(o-r)/f,this._x=(s+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<Number.EPSILON?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(qe(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,s=e._z,o=e._w,a=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+o*a+r*c-s*l,this._y=r*h+o*l+s*a-n*c,this._z=s*h+o*c+n*l-r*a,this._w=o*h-n*a-r*l-s*c,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let n=this._x,r=this._y,s=this._z,o=this._w,a=o*e._w+n*e._x+r*e._y+s*e._z;if(a<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,a=-a):this.copy(e),a>=1)return this._w=o,this._x=n,this._y=r,this._z=s,this;let l=1-a*a;if(l<=Number.EPSILON){let f=1-t;return this._w=f*o+t*this._w,this._x=f*n+t*this._x,this._y=f*r+t*this._y,this._z=f*s+t*this._z,this.normalize(),this}let c=Math.sqrt(l),h=Math.atan2(c,a),u=Math.sin((1-t)*h)/c,d=Math.sin(t*h)/c;return this._w=o*u+this._w*d,this._x=n*u+this._x*d,this._y=r*u+this._y*d,this._z=s*u+this._z*d,this._onChangeCallback(),this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),s=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},P=class i{constructor(e=0,t=0,n=0){i.prototype.isVector3=!0,this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(ph.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(ph.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6]*r,this.y=s[1]*t+s[4]*n+s[7]*r,this.z=s[2]*t+s[5]*n+s[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,s=e.elements,o=1/(s[3]*t+s[7]*n+s[11]*r+s[15]);return this.x=(s[0]*t+s[4]*n+s[8]*r+s[12])*o,this.y=(s[1]*t+s[5]*n+s[9]*r+s[13])*o,this.z=(s[2]*t+s[6]*n+s[10]*r+s[14])*o,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,s=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*r-a*n),h=2*(a*t-s*r),u=2*(s*n-o*t);return this.x=t+l*c+o*u-a*h,this.y=n+l*h+a*c-s*u,this.z=r+l*u+s*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,s=e.elements;return this.x=s[0]*t+s[4]*n+s[8]*r,this.y=s[1]*t+s[5]*n+s[9]*r,this.z=s[2]*t+s[6]*n+s[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=qe(this.x,e.x,t.x),this.y=qe(this.y,e.y,t.y),this.z=qe(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=qe(this.x,e,t),this.y=qe(this.y,e,t),this.z=qe(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(qe(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,s=e.z,o=t.x,a=t.y,l=t.z;return this.x=r*l-s*a,this.y=s*o-n*l,this.z=n*a-r*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return ec.copy(this).projectOnVector(e),this.sub(ec)}reflect(e){return this.sub(ec.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(qe(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},ec=new P,ph=new Dt,Wn=class{constructor(e=new P(1/0,1/0,1/0),t=new P(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Dn.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Dn.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Dn.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let s=n.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0)for(let o=0,a=s.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Dn):Dn.fromBufferAttribute(s,o),Dn.applyMatrix4(e.matrixWorld),this.expandByPoint(Dn);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Io.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Io.copy(n.boundingBox)),Io.applyMatrix4(e.matrixWorld),this.union(Io)}let r=e.children;for(let s=0,o=r.length;s<o;s++)this.expandByObject(r[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Dn),Dn.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(xs),Po.subVectors(this.max,xs),Tr.subVectors(e.a,xs),Ar.subVectors(e.b,xs),Rr.subVectors(e.c,xs),Si.subVectors(Ar,Tr),Ei.subVectors(Rr,Ar),Ji.subVectors(Tr,Rr);let t=[0,-Si.z,Si.y,0,-Ei.z,Ei.y,0,-Ji.z,Ji.y,Si.z,0,-Si.x,Ei.z,0,-Ei.x,Ji.z,0,-Ji.x,-Si.y,Si.x,0,-Ei.y,Ei.x,0,-Ji.y,Ji.x,0];return!tc(t,Tr,Ar,Rr,Po)||(t=[1,0,0,0,1,0,0,0,1],!tc(t,Tr,Ar,Rr,Po))?!1:(ko.crossVectors(Si,Ei),t=[ko.x,ko.y,ko.z],tc(t,Tr,Ar,Rr,Po))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Dn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Dn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Qn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Qn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Qn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Qn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Qn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Qn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Qn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Qn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Qn),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}},Qn=[new P,new P,new P,new P,new P,new P,new P,new P],Dn=new P,Io=new Wn,Tr=new P,Ar=new P,Rr=new P,Si=new P,Ei=new P,Ji=new P,xs=new P,Po=new P,ko=new P,ji=new P;function tc(i,e,t,n,r){for(let s=0,o=i.length-3;s<=o;s+=3){ji.fromArray(i,s);let a=r.x*Math.abs(ji.x)+r.y*Math.abs(ji.y)+r.z*Math.abs(ji.z),l=e.dot(ji),c=t.dot(ji),h=n.dot(ji);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var _p=new Wn,ys=new P,nc=new P,ci=class{constructor(e=new P,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):_p.setFromPoints(e).getCenter(n);let r=0;for(let s=0,o=e.length;s<o;s++)r=Math.max(r,n.distanceToSquared(e[s]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;ys.subVectors(e,this.center);let t=ys.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),r=(n-this.radius)*.5;this.center.addScaledVector(ys,r/n),this.radius+=r}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(nc.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(ys.copy(e.center).add(nc)),this.expandByPoint(ys.copy(e.center).sub(nc))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}},ei=new P,ic=new P,Lo=new P,wi=new P,rc=new P,Do=new P,sc=new P,Ps=class{constructor(e=new P,t=new P(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ei)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=ei.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ei.copy(this.origin).addScaledVector(this.direction,t),ei.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){ic.copy(e).add(t).multiplyScalar(.5),Lo.copy(t).sub(e).normalize(),wi.copy(this.origin).sub(ic);let s=e.distanceTo(t)*.5,o=-this.direction.dot(Lo),a=wi.dot(this.direction),l=-wi.dot(Lo),c=wi.lengthSq(),h=Math.abs(1-o*o),u,d,f,m;if(h>0)if(u=o*l-a,d=o*a-l,m=s*h,u>=0)if(d>=-m)if(d<=m){let g=1/h;u*=g,d*=g,f=u*(u+o*d+2*a)+d*(o*u+d+2*l)+c}else d=s,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d=-s,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;else d<=-m?(u=Math.max(0,-(-o*s+a)),d=u>0?-s:Math.min(Math.max(-s,-l),s),f=-u*u+d*(d+2*l)+c):d<=m?(u=0,d=Math.min(Math.max(-s,-l),s),f=d*(d+2*l)+c):(u=Math.max(0,-(o*s+a)),d=u>0?s:Math.min(Math.max(-s,-l),s),f=-u*u+d*(d+2*l)+c);else d=o>0?-s:s,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(ic).addScaledVector(Lo,d),f}intersectSphere(e,t){ei.subVectors(e.center,this.origin);let n=ei.dot(this.direction),r=ei.dot(ei)-n*n,s=e.radius*e.radius;if(r>s)return null;let o=Math.sqrt(s-r),a=n-o,l=n+o;return l<0?null:a<0?this.at(l,t):this.at(a,t)}intersectsSphere(e){return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,s,o,a,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),h>=0?(s=(e.min.y-d.y)*h,o=(e.max.y-d.y)*h):(s=(e.max.y-d.y)*h,o=(e.min.y-d.y)*h),n>o||s>r||((s>n||isNaN(n))&&(n=s),(o<r||isNaN(r))&&(r=o),u>=0?(a=(e.min.z-d.z)*u,l=(e.max.z-d.z)*u):(a=(e.max.z-d.z)*u,l=(e.min.z-d.z)*u),n>l||a>r)||((a>n||n!==n)&&(n=a),(l<r||r!==r)&&(r=l),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,ei)!==null}intersectTriangle(e,t,n,r,s){rc.subVectors(t,e),Do.subVectors(n,e),sc.crossVectors(rc,Do);let o=this.direction.dot(sc),a;if(o>0){if(r)return null;a=1}else if(o<0)a=-1,o=-o;else return null;wi.subVectors(this.origin,e);let l=a*this.direction.dot(Do.crossVectors(wi,Do));if(l<0)return null;let c=a*this.direction.dot(rc.cross(wi));if(c<0||l+c>o)return null;let h=-a*wi.dot(sc);return h<0?null:this.at(h/o,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ae=class i{constructor(e,t,n,r,s,o,a,l,c,h,u,d,f,m,g,x){i.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,s,o,a,l,c,h,u,d,f,m,g,x)}set(e,t,n,r,s,o,a,l,c,h,u,d,f,m,g,x){let p=this.elements;return p[0]=e,p[4]=t,p[8]=n,p[12]=r,p[1]=s,p[5]=o,p[9]=a,p[13]=l,p[2]=c,p[6]=h,p[10]=u,p[14]=d,p[3]=f,p[7]=m,p[11]=g,p[15]=x,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new i().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,n=e.elements,r=1/Cr.setFromMatrixColumn(e,0).length(),s=1/Cr.setFromMatrixColumn(e,1).length(),o=1/Cr.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*s,t[5]=n[5]*s,t[6]=n[6]*s,t[7]=0,t[8]=n[8]*o,t[9]=n[9]*o,t[10]=n[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,s=e.z,o=Math.cos(n),a=Math.sin(n),l=Math.cos(r),c=Math.sin(r),h=Math.cos(s),u=Math.sin(s);if(e.order==="XYZ"){let d=o*h,f=o*u,m=a*h,g=a*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=f+m*c,t[5]=d-g*c,t[9]=-a*l,t[2]=g-d*c,t[6]=m+f*c,t[10]=o*l}else if(e.order==="YXZ"){let d=l*h,f=l*u,m=c*h,g=c*u;t[0]=d+g*a,t[4]=m*a-f,t[8]=o*c,t[1]=o*u,t[5]=o*h,t[9]=-a,t[2]=f*a-m,t[6]=g+d*a,t[10]=o*l}else if(e.order==="ZXY"){let d=l*h,f=l*u,m=c*h,g=c*u;t[0]=d-g*a,t[4]=-o*u,t[8]=m+f*a,t[1]=f+m*a,t[5]=o*h,t[9]=g-d*a,t[2]=-o*c,t[6]=a,t[10]=o*l}else if(e.order==="ZYX"){let d=o*h,f=o*u,m=a*h,g=a*u;t[0]=l*h,t[4]=m*c-f,t[8]=d*c+g,t[1]=l*u,t[5]=g*c+d,t[9]=f*c-m,t[2]=-c,t[6]=a*l,t[10]=o*l}else if(e.order==="YZX"){let d=o*l,f=o*c,m=a*l,g=a*c;t[0]=l*h,t[4]=g-d*u,t[8]=m*u+f,t[1]=u,t[5]=o*h,t[9]=-a*h,t[2]=-c*h,t[6]=f*u+m,t[10]=d-g*u}else if(e.order==="XZY"){let d=o*l,f=o*c,m=a*l,g=a*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=d*u+g,t[5]=o*h,t[9]=f*u-m,t[2]=m*u-f,t[6]=a*h,t[10]=g*u+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Mp,e,Sp)}lookAt(e,t,n){let r=this.elements;return yn.subVectors(e,t),yn.lengthSq()===0&&(yn.z=1),yn.normalize(),Ti.crossVectors(n,yn),Ti.lengthSq()===0&&(Math.abs(n.z)===1?yn.x+=1e-4:yn.z+=1e-4,yn.normalize(),Ti.crossVectors(n,yn)),Ti.normalize(),No.crossVectors(yn,Ti),r[0]=Ti.x,r[4]=No.x,r[8]=yn.x,r[1]=Ti.y,r[5]=No.y,r[9]=yn.y,r[2]=Ti.z,r[6]=No.z,r[10]=yn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,s=this.elements,o=n[0],a=n[4],l=n[8],c=n[12],h=n[1],u=n[5],d=n[9],f=n[13],m=n[2],g=n[6],x=n[10],p=n[14],y=n[3],v=n[7],b=n[11],A=n[15],w=r[0],C=r[4],I=r[8],E=r[12],M=r[1],k=r[5],B=r[9],O=r[13],H=r[2],K=r[6],G=r[10],ne=r[14],V=r[3],ae=r[7],me=r[11],_e=r[15];return s[0]=o*w+a*M+l*H+c*V,s[4]=o*C+a*k+l*K+c*ae,s[8]=o*I+a*B+l*G+c*me,s[12]=o*E+a*O+l*ne+c*_e,s[1]=h*w+u*M+d*H+f*V,s[5]=h*C+u*k+d*K+f*ae,s[9]=h*I+u*B+d*G+f*me,s[13]=h*E+u*O+d*ne+f*_e,s[2]=m*w+g*M+x*H+p*V,s[6]=m*C+g*k+x*K+p*ae,s[10]=m*I+g*B+x*G+p*me,s[14]=m*E+g*O+x*ne+p*_e,s[3]=y*w+v*M+b*H+A*V,s[7]=y*C+v*k+b*K+A*ae,s[11]=y*I+v*B+b*G+A*me,s[15]=y*E+v*O+b*ne+A*_e,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],s=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],u=e[6],d=e[10],f=e[14],m=e[3],g=e[7],x=e[11],p=e[15];return m*(+s*l*u-r*c*u-s*a*d+n*c*d+r*a*f-n*l*f)+g*(+t*l*f-t*c*d+s*o*d-r*o*f+r*c*h-s*l*h)+x*(+t*c*u-t*a*f-s*o*u+n*o*f+s*a*h-n*c*h)+p*(-r*a*h-t*l*u+t*a*d+r*o*u-n*o*d+n*l*h)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],s=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],u=e[9],d=e[10],f=e[11],m=e[12],g=e[13],x=e[14],p=e[15],y=u*x*c-g*d*c+g*l*f-a*x*f-u*l*p+a*d*p,v=m*d*c-h*x*c-m*l*f+o*x*f+h*l*p-o*d*p,b=h*g*c-m*u*c+m*a*f-o*g*f-h*a*p+o*u*p,A=m*u*l-h*g*l-m*a*d+o*g*d+h*a*x-o*u*x,w=t*y+n*v+r*b+s*A;if(w===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let C=1/w;return e[0]=y*C,e[1]=(g*d*s-u*x*s-g*r*f+n*x*f+u*r*p-n*d*p)*C,e[2]=(a*x*s-g*l*s+g*r*c-n*x*c-a*r*p+n*l*p)*C,e[3]=(u*l*s-a*d*s-u*r*c+n*d*c+a*r*f-n*l*f)*C,e[4]=v*C,e[5]=(h*x*s-m*d*s+m*r*f-t*x*f-h*r*p+t*d*p)*C,e[6]=(m*l*s-o*x*s-m*r*c+t*x*c+o*r*p-t*l*p)*C,e[7]=(o*d*s-h*l*s+h*r*c-t*d*c-o*r*f+t*l*f)*C,e[8]=b*C,e[9]=(m*u*s-h*g*s-m*n*f+t*g*f+h*n*p-t*u*p)*C,e[10]=(o*g*s-m*a*s+m*n*c-t*g*c-o*n*p+t*a*p)*C,e[11]=(h*a*s-o*u*s-h*n*c+t*u*c+o*n*f-t*a*f)*C,e[12]=A*C,e[13]=(h*g*r-m*u*r+m*n*d-t*g*d-h*n*x+t*u*x)*C,e[14]=(m*a*r-o*g*r-m*n*l+t*g*l+o*n*x-t*a*x)*C,e[15]=(o*u*r-h*a*r+h*n*l-t*u*l-o*n*d+t*a*d)*C,this}scale(e){let t=this.elements,n=e.x,r=e.y,s=e.z;return t[0]*=n,t[4]*=r,t[8]*=s,t[1]*=n,t[5]*=r,t[9]*=s,t[2]*=n,t[6]*=r,t[10]*=s,t[3]*=n,t[7]*=r,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),s=1-n,o=e.x,a=e.y,l=e.z,c=s*o,h=s*a;return this.set(c*o+n,c*a-r*l,c*l+r*a,0,c*a+r*l,h*a+n,h*l-r*o,0,c*l-r*a,h*l+r*o,s*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,s,o){return this.set(1,n,s,0,e,1,o,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,s=t._x,o=t._y,a=t._z,l=t._w,c=s+s,h=o+o,u=a+a,d=s*c,f=s*h,m=s*u,g=o*h,x=o*u,p=a*u,y=l*c,v=l*h,b=l*u,A=n.x,w=n.y,C=n.z;return r[0]=(1-(g+p))*A,r[1]=(f+b)*A,r[2]=(m-v)*A,r[3]=0,r[4]=(f-b)*w,r[5]=(1-(d+p))*w,r[6]=(x+y)*w,r[7]=0,r[8]=(m+v)*C,r[9]=(x-y)*C,r[10]=(1-(d+g))*C,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements,s=Cr.set(r[0],r[1],r[2]).length(),o=Cr.set(r[4],r[5],r[6]).length(),a=Cr.set(r[8],r[9],r[10]).length();this.determinant()<0&&(s=-s),e.x=r[12],e.y=r[13],e.z=r[14],Nn.copy(this);let c=1/s,h=1/o,u=1/a;return Nn.elements[0]*=c,Nn.elements[1]*=c,Nn.elements[2]*=c,Nn.elements[4]*=h,Nn.elements[5]*=h,Nn.elements[6]*=h,Nn.elements[8]*=u,Nn.elements[9]*=u,Nn.elements[10]*=u,t.setFromRotationMatrix(Nn),n.x=s,n.y=o,n.z=a,this}makePerspective(e,t,n,r,s,o,a=Gn){let l=this.elements,c=2*s/(t-e),h=2*s/(n-r),u=(t+e)/(t-e),d=(n+r)/(n-r),f,m;if(a===Gn)f=-(o+s)/(o-s),m=-2*o*s/(o-s);else if(a===As)f=-o/(o-s),m=-o*s/(o-s);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return l[0]=c,l[4]=0,l[8]=u,l[12]=0,l[1]=0,l[5]=h,l[9]=d,l[13]=0,l[2]=0,l[6]=0,l[10]=f,l[14]=m,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,t,n,r,s,o,a=Gn){let l=this.elements,c=1/(t-e),h=1/(n-r),u=1/(o-s),d=(t+e)*c,f=(n+r)*h,m,g;if(a===Gn)m=(o+s)*u,g=-2*u;else if(a===As)m=s*u,g=-1*u;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return l[0]=2*c,l[4]=0,l[8]=0,l[12]=-d,l[1]=0,l[5]=2*h,l[9]=0,l[13]=-f,l[2]=0,l[6]=0,l[10]=g,l[14]=-m,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let r=0;r<16;r++)if(t[r]!==n[r])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},Cr=new P,Nn=new Ae,Mp=new P(0,0,0),Sp=new P(1,1,1),Ti=new P,No=new P,yn=new P,mh=new Ae,gh=new Dt,Gt=class i{constructor(e=0,t=0,n=0,r=i.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=r}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,s=r[0],o=r[4],a=r[8],l=r[1],c=r[5],h=r[9],u=r[2],d=r[6],f=r[10];switch(t){case"XYZ":this._y=Math.asin(qe(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-o,s)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-qe(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,s),this._z=0);break;case"ZXY":this._x=Math.asin(qe(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,s));break;case"ZYX":this._y=Math.asin(-qe(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,s)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(qe(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,s)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-qe(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(a,s)):(this._x=Math.atan2(-h,f),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return mh.makeRotationFromQuaternion(e),this.setFromRotationMatrix(mh,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return gh.setFromEuler(this),this.setFromQuaternion(gh,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Gt.DEFAULT_ORDER="XYZ";var ks=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Ep=0,xh=new P,Ir=new Dt,ti=new Ae,Uo=new P,bs=new P,wp=new P,Tp=new Dt,yh=new P(1,0,0),bh=new P(0,1,0),vh=new P(0,0,1),_h={type:"added"},Ap={type:"removed"},Pr={type:"childadded",child:null},oc={type:"childremoved",child:null},Nt=class i extends li{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Ep++}),this.uuid=Jr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let e=new P,t=new Gt,n=new Dt,r=new P(1,1,1);function s(){n.setFromEuler(t,!1)}function o(){t.setFromQuaternion(n,void 0,!1)}t._onChange(s),n._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:r},modelViewMatrix:{value:new Ae},normalMatrix:{value:new Ge}}),this.matrix=new Ae,this.matrixWorld=new Ae,this.matrixAutoUpdate=i.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=i.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new ks,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Ir.setFromAxisAngle(e,t),this.quaternion.multiply(Ir),this}rotateOnWorldAxis(e,t){return Ir.setFromAxisAngle(e,t),this.quaternion.premultiply(Ir),this}rotateX(e){return this.rotateOnAxis(yh,e)}rotateY(e){return this.rotateOnAxis(bh,e)}rotateZ(e){return this.rotateOnAxis(vh,e)}translateOnAxis(e,t){return xh.copy(e).applyQuaternion(this.quaternion),this.position.add(xh.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(yh,e)}translateY(e){return this.translateOnAxis(bh,e)}translateZ(e){return this.translateOnAxis(vh,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(ti.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Uo.copy(e):Uo.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),bs.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?ti.lookAt(bs,Uo,this.up):ti.lookAt(Uo,bs,this.up),this.quaternion.setFromRotationMatrix(ti),r&&(ti.extractRotation(r.matrixWorld),Ir.setFromRotationMatrix(ti),this.quaternion.premultiply(Ir.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(_h),Pr.child=e,this.dispatchEvent(Pr),Pr.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Ap),oc.child=e,this.dispatchEvent(oc),oc.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),ti.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),ti.multiply(e.parent.matrixWorld)),e.applyMatrix4(ti),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(_h),Pr.child=e,this.dispatchEvent(Pr),Pr.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let o=this.children[n].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let s=0,o=r.length;s<o;s++)r[s].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(bs,e,wp),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(bs,Tp,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t){let n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let r=this.children;for(let s=0,o=r.length;s<o;s++)r[s].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});let r={};r.uuid=this.uuid,r.type=this.type,this.name!==""&&(r.name=this.name),this.castShadow===!0&&(r.castShadow=!0),this.receiveShadow===!0&&(r.receiveShadow=!0),this.visible===!1&&(r.visible=!1),this.frustumCulled===!1&&(r.frustumCulled=!1),this.renderOrder!==0&&(r.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(r.matrixAutoUpdate=!1),this.isInstancedMesh&&(r.type="InstancedMesh",r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type="BatchedMesh",r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.visibility=this._visibility,r.active=this._active,r.bounds=this._bounds.map(a=>({boxInitialized:a.boxInitialized,boxMin:a.box.min.toArray(),boxMax:a.box.max.toArray(),sphereInitialized:a.sphereInitialized,sphereRadius:a.sphere.radius,sphereCenter:a.sphere.center.toArray()})),r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.geometryCount=this._geometryCount,r.matricesTexture=this._matricesTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere={center:r.boundingSphere.center.toArray(),radius:r.boundingSphere.radius}),this.boundingBox!==null&&(r.boundingBox={min:r.boundingBox.min.toArray(),max:r.boundingBox.max.toArray()}));function s(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=s(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];s(e.shapes,u)}else s(e.shapes,l)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(s(e.materials,this.material[l]));r.material=a}else r.material=s(e.materials,this.material);if(this.children.length>0){r.children=[];for(let a=0;a<this.children.length;a++)r.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];r.animations.push(s(e.animations,l))}}if(t){let a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),u=o(e.shapes),d=o(e.skeletons),f=o(e.animations),m=o(e.nodes);a.length>0&&(n.geometries=a),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),m.length>0&&(n.nodes=m)}return n.object=r,n;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let r=e.children[n];this.add(r.clone())}return this}};Nt.DEFAULT_UP=new P(0,1,0);Nt.DEFAULT_MATRIX_AUTO_UPDATE=!0;Nt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Un=new P,ni=new P,ac=new P,ii=new P,kr=new P,Lr=new P,Mh=new P,lc=new P,cc=new P,uc=new P,hc=new Mt,dc=new Mt,fc=new Mt,Ci=class i{constructor(e=new P,t=new P,n=new P){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),Un.subVectors(e,t),r.cross(Un);let s=r.lengthSq();return s>0?r.multiplyScalar(1/Math.sqrt(s)):r.set(0,0,0)}static getBarycoord(e,t,n,r,s){Un.subVectors(r,t),ni.subVectors(n,t),ac.subVectors(e,t);let o=Un.dot(Un),a=Un.dot(ni),l=Un.dot(ac),c=ni.dot(ni),h=ni.dot(ac),u=o*c-a*a;if(u===0)return s.set(0,0,0),null;let d=1/u,f=(c*l-a*h)*d,m=(o*h-a*l)*d;return s.set(1-f-m,m,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,ii)===null?!1:ii.x>=0&&ii.y>=0&&ii.x+ii.y<=1}static getInterpolation(e,t,n,r,s,o,a,l){return this.getBarycoord(e,t,n,r,ii)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(s,ii.x),l.addScaledVector(o,ii.y),l.addScaledVector(a,ii.z),l)}static getInterpolatedAttribute(e,t,n,r,s,o){return hc.setScalar(0),dc.setScalar(0),fc.setScalar(0),hc.fromBufferAttribute(e,t),dc.fromBufferAttribute(e,n),fc.fromBufferAttribute(e,r),o.setScalar(0),o.addScaledVector(hc,s.x),o.addScaledVector(dc,s.y),o.addScaledVector(fc,s.z),o}static isFrontFacing(e,t,n,r){return Un.subVectors(n,t),ni.subVectors(e,t),Un.cross(ni).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Un.subVectors(this.c,this.b),ni.subVectors(this.a,this.b),Un.cross(ni).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return i.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return i.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,r,s){return i.getInterpolation(e,this.a,this.b,this.c,t,n,r,s)}containsPoint(e){return i.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return i.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,s=this.c,o,a;kr.subVectors(r,n),Lr.subVectors(s,n),lc.subVectors(e,n);let l=kr.dot(lc),c=Lr.dot(lc);if(l<=0&&c<=0)return t.copy(n);cc.subVectors(e,r);let h=kr.dot(cc),u=Lr.dot(cc);if(h>=0&&u<=h)return t.copy(r);let d=l*u-h*c;if(d<=0&&l>=0&&h<=0)return o=l/(l-h),t.copy(n).addScaledVector(kr,o);uc.subVectors(e,s);let f=kr.dot(uc),m=Lr.dot(uc);if(m>=0&&f<=m)return t.copy(s);let g=f*c-l*m;if(g<=0&&c>=0&&m<=0)return a=c/(c-m),t.copy(n).addScaledVector(Lr,a);let x=h*m-f*u;if(x<=0&&u-h>=0&&f-m>=0)return Mh.subVectors(s,r),a=(u-h)/(u-h+(f-m)),t.copy(r).addScaledVector(Mh,a);let p=1/(x+g+d);return o=g*p,a=d*p,t.copy(n).addScaledVector(kr,o).addScaledVector(Lr,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Cd={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ai={h:0,s:0,l:0},Oo={h:0,s:0,l:0};function pc(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+(e-i)*6*t:t<1/2?e:t<2/3?i+(e-i)*6*(2/3-t):i}var Re=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let r=e;r&&r.isColor?this.copy(r):typeof r=="number"?this.setHex(r):typeof r=="string"&&this.setStyle(r)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=At){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,et.toWorkingColorSpace(this,t),this}setRGB(e,t,n,r=et.workingColorSpace){return this.r=e,this.g=t,this.b=n,et.toWorkingColorSpace(this,r),this}setHSL(e,t,n,r=et.workingColorSpace){if(e=xp(e,1),t=qe(t,0,1),n=qe(n,0,1),t===0)this.r=this.g=this.b=n;else{let s=n<=.5?n*(1+t):n+t-n*t,o=2*n-s;this.r=pc(o,s,e+1/3),this.g=pc(o,s,e),this.b=pc(o,s,e-1/3)}return et.toWorkingColorSpace(this,r),this}setStyle(e,t=At){function n(s){s!==void 0&&parseFloat(s)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,o=r[1],a=r[2];switch(o){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,t);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=r[1],o=s.length;if(o===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(s,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=At){let n=Cd[e.toLowerCase()];return n!==void 0?this.setHex(n,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=ri(e.r),this.g=ri(e.g),this.b=ri(e.b),this}copyLinearToSRGB(e){return this.r=zr(e.r),this.g=zr(e.g),this.b=zr(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=At){return et.fromWorkingColorSpace(Zt.copy(this),e),Math.round(qe(Zt.r*255,0,255))*65536+Math.round(qe(Zt.g*255,0,255))*256+Math.round(qe(Zt.b*255,0,255))}getHexString(e=At){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=et.workingColorSpace){et.fromWorkingColorSpace(Zt.copy(this),t);let n=Zt.r,r=Zt.g,s=Zt.b,o=Math.max(n,r,s),a=Math.min(n,r,s),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let u=o-a;switch(c=h<=.5?u/(o+a):u/(2-o-a),o){case n:l=(r-s)/u+(r<s?6:0);break;case r:l=(s-n)/u+2;break;case s:l=(n-r)/u+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=et.workingColorSpace){return et.fromWorkingColorSpace(Zt.copy(this),t),e.r=Zt.r,e.g=Zt.g,e.b=Zt.b,e}getStyle(e=At){et.fromWorkingColorSpace(Zt.copy(this),e);let t=Zt.r,n=Zt.g,r=Zt.b;return e!==At?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`}offsetHSL(e,t,n){return this.getHSL(Ai),this.setHSL(Ai.h+e,Ai.s+t,Ai.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Ai),e.getHSL(Oo);let n=Jl(Ai.h,Oo.h,t),r=Jl(Ai.s,Oo.s,t),s=Jl(Ai.l,Oo.l,t);return this.setHSL(n,r,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,s=e.elements;return this.r=s[0]*t+s[3]*n+s[6]*r,this.g=s[1]*t+s[4]*n+s[7]*r,this.b=s[2]*t+s[5]*n+s[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Zt=new Re;Re.NAMES=Cd;var Rp=0,Xn=class extends li{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Rp++}),this.uuid=Jr(),this.name="",this.type="Material",this.blending=ir,this.side=oi,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=ta,this.blendDst=na,this.blendEquation=Pi,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Re(0,0,0),this.blendAlpha=0,this.depthFunc=rr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=wc,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=tr,this.stencilZFail=tr,this.stencilZPass=tr,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];if(r===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}r&&r.isColor?r.set(n):r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==ir&&(n.blending=this.blending),this.side!==oi&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==ta&&(n.blendSrc=this.blendSrc),this.blendDst!==na&&(n.blendDst=this.blendDst),this.blendEquation!==Pi&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==rr&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==wc&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==tr&&(n.stencilFail=this.stencilFail),this.stencilZFail!==tr&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==tr&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(s){let o=[];for(let a in s){let l=s[a];delete l.metadata,o.push(l)}return o}if(t){let s=r(e.textures),o=r(e.images);s.length>0&&(n.textures=s),o.length>0&&(n.images=o)}return n}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let r=t.length;n=new Array(r);for(let s=0;s!==r;++s)n[s]=t[s].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}onBuild(){console.warn("Material: onBuild() has been removed.")}},rn=class extends Xn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Re(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Gt,this.combine=Na,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var It=new P,Fo=new j,pt=class{constructor(e,t,n=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Tc,this.updateRanges=[],this.gpuType=Fn,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,s=this.itemSize;r<s;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)Fo.fromBufferAttribute(this,t),Fo.applyMatrix3(e),this.setXY(t,Fo.x,Fo.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.applyMatrix3(e),this.setXYZ(t,It.x,It.y,It.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.applyMatrix4(e),this.setXYZ(t,It.x,It.y,It.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.applyNormalMatrix(e),this.setXYZ(t,It.x,It.y,It.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)It.fromBufferAttribute(this,t),It.transformDirection(e),this.setXYZ(t,It.x,It.y,It.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=gs(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=dn(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=gs(t,this.array)),t}setX(e,t){return this.normalized&&(t=dn(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=gs(t,this.array)),t}setY(e,t){return this.normalized&&(t=dn(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=gs(t,this.array)),t}setZ(e,t){return this.normalized&&(t=dn(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=gs(t,this.array)),t}setW(e,t){return this.normalized&&(t=dn(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=dn(t,this.array),n=dn(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=dn(t,this.array),n=dn(n,this.array),r=dn(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,s){return e*=this.itemSize,this.normalized&&(t=dn(t,this.array),n=dn(n,this.array),r=dn(r,this.array),s=dn(s,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Tc&&(e.usage=this.usage),e}};var Ls=class extends pt{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Ds=class extends pt{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var Ye=class extends pt{constructor(e,t,n){super(new Float32Array(e),t,n)}},Cp=0,En=new Ae,mc=new Nt,Dr=new P,bn=new Wn,vs=new Wn,Ht=new P,Rt=class i extends li{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Cp++}),this.uuid=Jr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Zc(e)?Ds:Ls)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let s=new Ge().getNormalMatrix(e);n.applyNormalMatrix(s),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return En.makeRotationFromQuaternion(e),this.applyMatrix4(En),this}rotateX(e){return En.makeRotationX(e),this.applyMatrix4(En),this}rotateY(e){return En.makeRotationY(e),this.applyMatrix4(En),this}rotateZ(e){return En.makeRotationZ(e),this.applyMatrix4(En),this}translate(e,t,n){return En.makeTranslation(e,t,n),this.applyMatrix4(En),this}scale(e,t,n){return En.makeScale(e,t,n),this.applyMatrix4(En),this}lookAt(e){return mc.lookAt(e),mc.updateMatrix(),this.applyMatrix4(mc.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Dr).negate(),this.translate(Dr.x,Dr.y,Dr.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let r=0,s=e.length;r<s;r++){let o=e[r];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Ye(n,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let s=e[r];t.setXYZ(r,s.x,s.y,s.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Wn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new P(-1/0,-1/0,-1/0),new P(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,r=t.length;n<r;n++){let s=t[n];bn.setFromBufferAttribute(s),this.morphTargetsRelative?(Ht.addVectors(this.boundingBox.min,bn.min),this.boundingBox.expandByPoint(Ht),Ht.addVectors(this.boundingBox.max,bn.max),this.boundingBox.expandByPoint(Ht)):(this.boundingBox.expandByPoint(bn.min),this.boundingBox.expandByPoint(bn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ci);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new P,1/0);return}if(e){let n=this.boundingSphere.center;if(bn.setFromBufferAttribute(e),t)for(let s=0,o=t.length;s<o;s++){let a=t[s];vs.setFromBufferAttribute(a),this.morphTargetsRelative?(Ht.addVectors(bn.min,vs.min),bn.expandByPoint(Ht),Ht.addVectors(bn.max,vs.max),bn.expandByPoint(Ht)):(bn.expandByPoint(vs.min),bn.expandByPoint(vs.max))}bn.getCenter(n);let r=0;for(let s=0,o=e.count;s<o;s++)Ht.fromBufferAttribute(e,s),r=Math.max(r,n.distanceToSquared(Ht));if(t)for(let s=0,o=t.length;s<o;s++){let a=t[s],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Ht.fromBufferAttribute(a,c),l&&(Dr.fromBufferAttribute(e,c),Ht.add(Dr)),r=Math.max(r,n.distanceToSquared(Ht))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,r=t.normal,s=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new pt(new Float32Array(4*n.count),4));let o=this.getAttribute("tangent"),a=[],l=[];for(let I=0;I<n.count;I++)a[I]=new P,l[I]=new P;let c=new P,h=new P,u=new P,d=new j,f=new j,m=new j,g=new P,x=new P;function p(I,E,M){c.fromBufferAttribute(n,I),h.fromBufferAttribute(n,E),u.fromBufferAttribute(n,M),d.fromBufferAttribute(s,I),f.fromBufferAttribute(s,E),m.fromBufferAttribute(s,M),h.sub(c),u.sub(c),f.sub(d),m.sub(d);let k=1/(f.x*m.y-m.x*f.y);isFinite(k)&&(g.copy(h).multiplyScalar(m.y).addScaledVector(u,-f.y).multiplyScalar(k),x.copy(u).multiplyScalar(f.x).addScaledVector(h,-m.x).multiplyScalar(k),a[I].add(g),a[E].add(g),a[M].add(g),l[I].add(x),l[E].add(x),l[M].add(x))}let y=this.groups;y.length===0&&(y=[{start:0,count:e.count}]);for(let I=0,E=y.length;I<E;++I){let M=y[I],k=M.start,B=M.count;for(let O=k,H=k+B;O<H;O+=3)p(e.getX(O+0),e.getX(O+1),e.getX(O+2))}let v=new P,b=new P,A=new P,w=new P;function C(I){A.fromBufferAttribute(r,I),w.copy(A);let E=a[I];v.copy(E),v.sub(A.multiplyScalar(A.dot(E))).normalize(),b.crossVectors(w,E);let k=b.dot(l[I])<0?-1:1;o.setXYZW(I,v.x,v.y,v.z,k)}for(let I=0,E=y.length;I<E;++I){let M=y[I],k=M.start,B=M.count;for(let O=k,H=k+B;O<H;O+=3)C(e.getX(O+0)),C(e.getX(O+1)),C(e.getX(O+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new pt(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let r=new P,s=new P,o=new P,a=new P,l=new P,c=new P,h=new P,u=new P;if(e)for(let d=0,f=e.count;d<f;d+=3){let m=e.getX(d+0),g=e.getX(d+1),x=e.getX(d+2);r.fromBufferAttribute(t,m),s.fromBufferAttribute(t,g),o.fromBufferAttribute(t,x),h.subVectors(o,s),u.subVectors(r,s),h.cross(u),a.fromBufferAttribute(n,m),l.fromBufferAttribute(n,g),c.fromBufferAttribute(n,x),a.add(h),l.add(h),c.add(h),n.setXYZ(m,a.x,a.y,a.z),n.setXYZ(g,l.x,l.y,l.z),n.setXYZ(x,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)r.fromBufferAttribute(t,d+0),s.fromBufferAttribute(t,d+1),o.fromBufferAttribute(t,d+2),h.subVectors(o,s),u.subVectors(r,s),h.cross(u),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Ht.fromBufferAttribute(e,t),Ht.normalize(),e.setXYZ(t,Ht.x,Ht.y,Ht.z)}toNonIndexed(){function e(a,l){let c=a.array,h=a.itemSize,u=a.normalized,d=new c.constructor(l.length*h),f=0,m=0;for(let g=0,x=l.length;g<x;g++){a.isInterleavedBufferAttribute?f=l[g]*a.data.stride+a.offset:f=l[g]*h;for(let p=0;p<h;p++)d[m++]=c[f++]}return new pt(d,h,u)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new i,n=this.index.array,r=this.attributes;for(let a in r){let l=r[a],c=e(l,n);t.setAttribute(a,c)}let s=this.morphAttributes;for(let a in s){let l=[],c=s[a];for(let h=0,u=c.length;h<u;h++){let d=c[h],f=e(d,n);l.push(f)}t.morphAttributes[a]=l}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let r={},s=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){let f=c[u];h.push(f.toJSON(e.data))}h.length>0&&(r[l]=h,s=!0)}s&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere={center:a.center.toArray(),radius:a.radius}),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone(t));let r=e.attributes;for(let c in r){let h=r[c];this.setAttribute(c,h.clone(t))}let s=e.morphAttributes;for(let c in s){let h=[],u=s[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let c=0,h=o.length;c<h;c++){let u=o[c];this.addGroup(u.start,u.count,u.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},Sh=new Ae,Qi=new Ps,zo=new ci,Eh=new P,Bo=new P,Ho=new P,Go=new P,gc=new P,Vo=new P,wh=new P,Wo=new P,Ze=class extends Nt{constructor(e=new Rt,t=new rn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let r=t[n[0]];if(r!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,o=r.length;s<o;s++){let a=r[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,s=n.morphAttributes.position,o=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let a=this.morphTargetInfluences;if(s&&a){Vo.set(0,0,0);for(let l=0,c=s.length;l<c;l++){let h=a[l],u=s[l];h!==0&&(gc.fromBufferAttribute(u,e),o?Vo.addScaledVector(gc,h):Vo.addScaledVector(gc.sub(t),h))}t.add(Vo)}return t}raycast(e,t){let n=this.geometry,r=this.material,s=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),zo.copy(n.boundingSphere),zo.applyMatrix4(s),Qi.copy(e.ray).recast(e.near),!(zo.containsPoint(Qi.origin)===!1&&(Qi.intersectSphere(zo,Eh)===null||Qi.origin.distanceToSquared(Eh)>(e.far-e.near)**2))&&(Sh.copy(s).invert(),Qi.copy(e.ray).applyMatrix4(Sh),!(n.boundingBox!==null&&Qi.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,Qi)))}_computeIntersections(e,t,n){let r,s=this.geometry,o=this.material,a=s.index,l=s.attributes.position,c=s.attributes.uv,h=s.attributes.uv1,u=s.attributes.normal,d=s.groups,f=s.drawRange;if(a!==null)if(Array.isArray(o))for(let m=0,g=d.length;m<g;m++){let x=d[m],p=o[x.materialIndex],y=Math.max(x.start,f.start),v=Math.min(a.count,Math.min(x.start+x.count,f.start+f.count));for(let b=y,A=v;b<A;b+=3){let w=a.getX(b),C=a.getX(b+1),I=a.getX(b+2);r=Xo(this,p,e,n,c,h,u,w,C,I),r&&(r.faceIndex=Math.floor(b/3),r.face.materialIndex=x.materialIndex,t.push(r))}}else{let m=Math.max(0,f.start),g=Math.min(a.count,f.start+f.count);for(let x=m,p=g;x<p;x+=3){let y=a.getX(x),v=a.getX(x+1),b=a.getX(x+2);r=Xo(this,o,e,n,c,h,u,y,v,b),r&&(r.faceIndex=Math.floor(x/3),t.push(r))}}else if(l!==void 0)if(Array.isArray(o))for(let m=0,g=d.length;m<g;m++){let x=d[m],p=o[x.materialIndex],y=Math.max(x.start,f.start),v=Math.min(l.count,Math.min(x.start+x.count,f.start+f.count));for(let b=y,A=v;b<A;b+=3){let w=b,C=b+1,I=b+2;r=Xo(this,p,e,n,c,h,u,w,C,I),r&&(r.faceIndex=Math.floor(b/3),r.face.materialIndex=x.materialIndex,t.push(r))}}else{let m=Math.max(0,f.start),g=Math.min(l.count,f.start+f.count);for(let x=m,p=g;x<p;x+=3){let y=x,v=x+1,b=x+2;r=Xo(this,o,e,n,c,h,u,y,v,b),r&&(r.faceIndex=Math.floor(x/3),t.push(r))}}}};function Ip(i,e,t,n,r,s,o,a){let l;if(e.side===qt?l=n.intersectTriangle(o,s,r,!0,a):l=n.intersectTriangle(r,s,o,e.side===oi,a),l===null)return null;Wo.copy(a),Wo.applyMatrix4(i.matrixWorld);let c=t.ray.origin.distanceTo(Wo);return c<t.near||c>t.far?null:{distance:c,point:Wo.clone(),object:i}}function Xo(i,e,t,n,r,s,o,a,l,c){i.getVertexPosition(a,Bo),i.getVertexPosition(l,Ho),i.getVertexPosition(c,Go);let h=Ip(i,e,t,n,Bo,Ho,Go,wh);if(h){let u=new P;Ci.getBarycoord(wh,Bo,Ho,Go,u),r&&(h.uv=Ci.getInterpolatedAttribute(r,a,l,c,u,new j)),s&&(h.uv1=Ci.getInterpolatedAttribute(s,a,l,c,u,new j)),o&&(h.normal=Ci.getInterpolatedAttribute(o,a,l,c,u,new P),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a,b:l,c,normal:new P,materialIndex:0};Ci.getNormal(Bo,Ho,Go,d.normal),h.face=d,h.barycoord=u}return h}var Pt=class i extends Rt{constructor(e=1,t=1,n=1,r=1,s=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:s,depthSegments:o};let a=this;r=Math.floor(r),s=Math.floor(s),o=Math.floor(o);let l=[],c=[],h=[],u=[],d=0,f=0;m("z","y","x",-1,-1,n,t,e,o,s,0),m("z","y","x",1,-1,n,t,-e,o,s,1),m("x","z","y",1,1,e,n,t,r,o,2),m("x","z","y",1,-1,e,n,-t,r,o,3),m("x","y","z",1,-1,e,t,n,r,s,4),m("x","y","z",-1,-1,e,t,-n,r,s,5),this.setIndex(l),this.setAttribute("position",new Ye(c,3)),this.setAttribute("normal",new Ye(h,3)),this.setAttribute("uv",new Ye(u,2));function m(g,x,p,y,v,b,A,w,C,I,E){let M=b/C,k=A/I,B=b/2,O=A/2,H=w/2,K=C+1,G=I+1,ne=0,V=0,ae=new P;for(let me=0;me<G;me++){let _e=me*k-O;for(let He=0;He<K;He++){let st=He*M-B;ae[g]=st*y,ae[x]=_e*v,ae[p]=H,c.push(ae.x,ae.y,ae.z),ae[g]=0,ae[x]=0,ae[p]=w>0?1:-1,h.push(ae.x,ae.y,ae.z),u.push(He/C),u.push(1-me/I),ne+=1}}for(let me=0;me<I;me++)for(let _e=0;_e<C;_e++){let He=d+_e+K*me,st=d+_e+K*(me+1),Y=d+(_e+1)+K*(me+1),re=d+(_e+1)+K*me;l.push(He,st,re),l.push(st,Y,re),V+=6}a.addGroup(f,V,E),f+=V,d+=ne}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function fr(i){let e={};for(let t in i){e[t]={};for(let n in i[t]){let r=i[t][n];r&&(r.isColor||r.isMatrix3||r.isMatrix4||r.isVector2||r.isVector3||r.isVector4||r.isTexture||r.isQuaternion)?r.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=r.clone():Array.isArray(r)?e[t][n]=r.slice():e[t][n]=r}}return e}function jt(i){let e={};for(let t=0;t<i.length;t++){let n=fr(i[t]);for(let r in n)e[r]=n[r]}return e}function Pp(i){let e=[];for(let t=0;t<i.length;t++)e.push(i[t].clone());return e}function $c(i){let e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:et.workingColorSpace}var Id={clone:fr,merge:jt},kp=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Lp=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Jt=class extends Xn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=kp,this.fragmentShader=Lp,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=fr(e.uniforms),this.uniformsGroups=Pp(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let r in this.uniforms){let o=this.uniforms[r].value;o&&o.isTexture?t.uniforms[r]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[r]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[r]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[r]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[r]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[r]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[r]={type:"m4",value:o.toArray()}:t.uniforms[r]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let r in this.extensions)this.extensions[r]===!0&&(n[r]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}},Ns=class extends Nt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ae,this.projectionMatrix=new Ae,this.projectionMatrixInverse=new Ae,this.coordinateSystem=Gn}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Ri=new P,Th=new j,Ah=new j,$t=class extends Ns{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=sa*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan($l*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return sa*2*Math.atan(Math.tan($l*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Ri.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Ri.x,Ri.y).multiplyScalar(-e/Ri.z),Ri.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Ri.x,Ri.y).multiplyScalar(-e/Ri.z)}getViewSize(e,t){return this.getViewBounds(e,Th,Ah),t.subVectors(Ah,Th)}setViewOffset(e,t,n,r,s,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=s,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan($l*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,s=-.5*r,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;s+=o.offsetX*r/l,t-=o.offsetY*n/c,r*=o.width/l,n*=o.height/c}let a=this.filmOffset;a!==0&&(s+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+r,t,t-n,e,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},Nr=-90,Ur=1,ca=class extends Nt{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new $t(Nr,Ur,e,t);r.layers=this.layers,this.add(r);let s=new $t(Nr,Ur,e,t);s.layers=this.layers,this.add(s);let o=new $t(Nr,Ur,e,t);o.layers=this.layers,this.add(o);let a=new $t(Nr,Ur,e,t);a.layers=this.layers,this.add(a);let l=new $t(Nr,Ur,e,t);l.layers=this.layers,this.add(l);let c=new $t(Nr,Ur,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,s,o,a,l]=t;for(let c of t)this.remove(c);if(e===Gn)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===As)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[s,o,a,l,c,h]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),m=e.xr.enabled;e.xr.enabled=!1;let g=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,e.setRenderTarget(n,0,r),e.render(t,s),e.setRenderTarget(n,1,r),e.render(t,o),e.setRenderTarget(n,2,r),e.render(t,a),e.setRenderTarget(n,3,r),e.render(t,l),e.setRenderTarget(n,4,r),e.render(t,c),n.texture.generateMipmaps=g,e.setRenderTarget(n,5,r),e.render(t,h),e.setRenderTarget(u,d,f),e.xr.enabled=m,n.texture.needsPMREMUpdate=!0}},Us=class extends nn{constructor(e,t,n,r,s,o,a,l,c,h){e=e!==void 0?e:[],t=t!==void 0?t:cr,super(e,t,n,r,s,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},ua=class extends Vn{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new Us(r,t.mapping,t.wrapS,t.wrapT,t.magFilter,t.minFilter,t.format,t.type,t.anisotropy,t.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.generateMipmaps=t.generateMipmaps!==void 0?t.generateMipmaps:!1,this.texture.minFilter=t.minFilter!==void 0?t.minFilter:tn}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new Pt(5,5,5),s=new Jt({name:"CubemapFromEquirect",uniforms:fr(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:qt,blending:pi});s.uniforms.tEquirect.value=t;let o=new Ze(r,s),a=t.minFilter;return t.minFilter===Oi&&(t.minFilter=tn),new ca(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t,n,r){let s=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,n,r);e.setRenderTarget(s)}};var Os=class extends Nt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Gt,this.environmentIntensity=1,this.environmentRotation=new Gt,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}};var Li=class extends nn{constructor(e=null,t=1,n=1,r,s,o,a,l,c=fn,h=fn,u,d){super(null,o,a,l,c,h,r,s,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Br=class extends pt{constructor(e,t,n,r=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=r}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Or=new Ae,Rh=new Ae,qo=[],Ch=new Wn,Dp=new Ae,_s=new Ze,Ms=new ci,Hr=class extends Ze{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Br(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let r=0;r<n;r++)this.setMatrixAt(r,Dp)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new Wn),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Or),Ch.copy(e.boundingBox).applyMatrix4(Or),this.boundingBox.union(Ch)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new ci),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Or),Ms.copy(e.boundingSphere).applyMatrix4(Or),this.boundingSphere.union(Ms)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,r=this.morphTexture.source.data.data,s=n.length+1,o=e*s+1;for(let a=0;a<n.length;a++)n[a]=r[o+a]}raycast(e,t){let n=this.matrixWorld,r=this.count;if(_s.geometry=this.geometry,_s.material=this.material,_s.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Ms.copy(this.boundingSphere),Ms.applyMatrix4(n),e.ray.intersectsSphere(Ms)!==!1))for(let s=0;s<r;s++){this.getMatrixAt(s,Or),Rh.multiplyMatrices(n,Or),_s.matrixWorld=Rh,_s.raycast(e,qo);for(let o=0,a=qo.length;o<a;o++){let l=qo[o];l.instanceId=s,l.object=this,t.push(l)}qo.length=0}}setColorAt(e,t){this.instanceColor===null&&(this.instanceColor=new Br(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3)}setMatrixAt(e,t){t.toArray(this.instanceMatrix.array,e*16)}setMorphAt(e,t){let n=t.morphTargetInfluences,r=n.length+1;this.morphTexture===null&&(this.morphTexture=new Li(new Float32Array(r*this.count),r,this.count,Ha,Fn));let s=this.morphTexture.source.data.data,o=0;for(let c=0;c<n.length;c++)o+=n[c];let a=this.geometry.morphTargetsRelative?1:1-o,l=r*e;s[l]=a,s.set(n,l+1)}updateMorphTargets(){}dispose(){return this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this}},xc=new P,Np=new P,Up=new Ge,Hn=class{constructor(e=new P(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=xc.subVectors(n,t).cross(Np.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let n=e.delta(xc),r=this.normal.dot(n);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let s=-(e.start.dot(this.normal)+this.constant)/r;return s<0||s>1?null:t.copy(e.start).addScaledVector(n,s)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Up.getNormalMatrix(e),r=this.coplanarPoint(xc).applyMatrix4(e),s=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},er=new ci,Yo=new P,Gr=class{constructor(e=new Hn,t=new Hn,n=new Hn,r=new Hn,s=new Hn,o=new Hn){this.planes=[e,t,n,r,s,o]}set(e,t,n,r,s,o){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(n),a[3].copy(r),a[4].copy(s),a[5].copy(o),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=Gn){let n=this.planes,r=e.elements,s=r[0],o=r[1],a=r[2],l=r[3],c=r[4],h=r[5],u=r[6],d=r[7],f=r[8],m=r[9],g=r[10],x=r[11],p=r[12],y=r[13],v=r[14],b=r[15];if(n[0].setComponents(l-s,d-c,x-f,b-p).normalize(),n[1].setComponents(l+s,d+c,x+f,b+p).normalize(),n[2].setComponents(l+o,d+h,x+m,b+y).normalize(),n[3].setComponents(l-o,d-h,x-m,b-y).normalize(),n[4].setComponents(l-a,d-u,x-g,b-v).normalize(),t===Gn)n[5].setComponents(l+a,d+u,x+g,b+v).normalize();else if(t===As)n[5].setComponents(a,u,g,v).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),er.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),er.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(er)}intersectsSprite(e){return er.center.set(0,0,0),er.radius=.7071067811865476,er.applyMatrix4(e.matrixWorld),this.intersectsSphere(er)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(Yo.x=r.normal.x>0?e.max.x:e.min.x,Yo.y=r.normal.y>0?e.max.y:e.min.y,Yo.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(Yo)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var Vr=class extends Xn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Re(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Ih=new Ae,Ac=new Ps,Ko=new ci,Zo=new P,Fs=class extends Nt{constructor(e=new Rt,t=new Vr){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let n=this.geometry,r=this.matrixWorld,s=e.params.Points.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Ko.copy(n.boundingSphere),Ko.applyMatrix4(r),Ko.radius+=s,e.ray.intersectsSphere(Ko)===!1)return;Ih.copy(r).invert(),Ac.copy(e.ray).applyMatrix4(Ih);let a=s/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=n.index,u=n.attributes.position;if(c!==null){let d=Math.max(0,o.start),f=Math.min(c.count,o.start+o.count);for(let m=d,g=f;m<g;m++){let x=c.getX(m);Zo.fromBufferAttribute(u,x),Ph(Zo,x,l,r,e,t,this)}}else{let d=Math.max(0,o.start),f=Math.min(u.count,o.start+o.count);for(let m=d,g=f;m<g;m++)Zo.fromBufferAttribute(u,m),Ph(Zo,m,l,r,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let r=t[n[0]];if(r!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,o=r.length;s<o;s++){let a=r[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}};function Ph(i,e,t,n,r,s,o){let a=Ac.distanceSqToPoint(i);if(a<t){let l=new P;Ac.closestPointToPoint(i,l),l.applyMatrix4(n);let c=r.ray.origin.distanceTo(l);if(c<r.near||c>r.far)return;s.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}var mt=class extends Nt{constructor(){super(),this.isGroup=!0,this.type="Group"}};var qn=class extends nn{constructor(e,t,n,r,s,o,a,l,c){super(e,t,n,r,s,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},zs=class extends nn{constructor(e,t,n,r,s,o,a,l,c,h=nr){if(h!==nr&&h!==sr)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");n===void 0&&h===nr&&(n=Fi),n===void 0&&h===sr&&(n=hr),super(null,r,s,o,a,l,h,n,c),this.isDepthTexture=!0,this.image={width:e,height:t},this.magFilter=a!==void 0?a:fn,this.minFilter=l!==void 0?l:fn,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},vn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200}getPoint(){return console.warn("THREE.Curve: .getPoint() not implemented."),null}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,r=this.getPoint(0),s=0;t.push(0);for(let o=1;o<=e;o++)n=this.getPoint(o/e),s+=n.distanceTo(r),t.push(s),r=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t){let n=this.getLengths(),r=0,s=n.length,o;t?o=t:o=e*n[s-1];let a=0,l=s-1,c;for(;a<=l;)if(r=Math.floor(a+(l-a)/2),c=n[r]-o,c<0)a=r+1;else if(c>0)l=r-1;else{l=r;break}if(r=l,n[r]===o)return r/(s-1);let h=n[r],d=n[r+1]-h,f=(o-h)/d;return(r+f)/(s-1)}getTangent(e,t){let r=e-1e-4,s=e+1e-4;r<0&&(r=0),s>1&&(s=1);let o=this.getPoint(r),a=this.getPoint(s),l=t||(o.isVector2?new j:new P);return l.copy(a).sub(o).normalize(),l}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t){let n=new P,r=[],s=[],o=[],a=new P,l=new Ae;for(let f=0;f<=e;f++){let m=f/e;r[f]=this.getTangentAt(m,new P)}s[0]=new P,o[0]=new P;let c=Number.MAX_VALUE,h=Math.abs(r[0].x),u=Math.abs(r[0].y),d=Math.abs(r[0].z);h<=c&&(c=h,n.set(1,0,0)),u<=c&&(c=u,n.set(0,1,0)),d<=c&&n.set(0,0,1),a.crossVectors(r[0],n).normalize(),s[0].crossVectors(r[0],a),o[0].crossVectors(r[0],s[0]);for(let f=1;f<=e;f++){if(s[f]=s[f-1].clone(),o[f]=o[f-1].clone(),a.crossVectors(r[f-1],r[f]),a.length()>Number.EPSILON){a.normalize();let m=Math.acos(qe(r[f-1].dot(r[f]),-1,1));s[f].applyMatrix4(l.makeRotationAxis(a,m))}o[f].crossVectors(r[f],s[f])}if(t===!0){let f=Math.acos(qe(s[0].dot(s[e]),-1,1));f/=e,r[0].dot(a.crossVectors(s[0],s[e]))>0&&(f=-f);for(let m=1;m<=e;m++)s[m].applyMatrix4(l.makeRotationAxis(r[m],f*m)),o[m].crossVectors(r[m],s[m])}return{tangents:r,normals:s,binormals:o}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.6,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},Wr=class extends vn{constructor(e=0,t=0,n=1,r=1,s=0,o=Math.PI*2,a=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=r,this.aStartAngle=s,this.aEndAngle=o,this.aClockwise=a,this.aRotation=l}getPoint(e,t=new j){let n=t,r=Math.PI*2,s=this.aEndAngle-this.aStartAngle,o=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=r;for(;s>r;)s-=r;s<Number.EPSILON&&(o?s=0:s=r),this.aClockwise===!0&&!o&&(s===r?s=-r:s=s-r);let a=this.aStartAngle+e*s,l=this.aX+this.xRadius*Math.cos(a),c=this.aY+this.yRadius*Math.sin(a);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),d=l-this.aX,f=c-this.aY;l=d*h-f*u+this.aX,c=d*u+f*h+this.aY}return n.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},ha=class extends Wr{constructor(e,t,n,r,s,o){super(e,t,n,n,r,s,o),this.isArcCurve=!0,this.type="ArcCurve"}};function Jc(){let i=0,e=0,t=0,n=0;function r(s,o,a,l){i=s,e=a,t=-3*s+3*o-2*a-l,n=2*s-2*o+a+l}return{initCatmullRom:function(s,o,a,l,c){r(o,a,c*(a-s),c*(l-o))},initNonuniformCatmullRom:function(s,o,a,l,c,h,u){let d=(o-s)/c-(a-s)/(c+h)+(a-o)/h,f=(a-o)/h-(l-o)/(h+u)+(l-a)/u;d*=h,f*=h,r(o,a,d,f)},calc:function(s){let o=s*s,a=o*s;return i+e*s+t*o+n*a}}}var $o=new P,yc=new Jc,bc=new Jc,vc=new Jc,Xr=class extends vn{constructor(e=[],t=!1,n="centripetal",r=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=n,this.tension=r}getPoint(e,t=new P){let n=t,r=this.points,s=r.length,o=(s-(this.closed?0:1))*e,a=Math.floor(o),l=o-a;this.closed?a+=a>0?0:(Math.floor(Math.abs(a)/s)+1)*s:l===0&&a===s-1&&(a=s-2,l=1);let c,h;this.closed||a>0?c=r[(a-1)%s]:($o.subVectors(r[0],r[1]).add(r[0]),c=$o);let u=r[a%s],d=r[(a+1)%s];if(this.closed||a+2<s?h=r[(a+2)%s]:($o.subVectors(r[s-1],r[s-2]).add(r[s-1]),h=$o),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,m=Math.pow(c.distanceToSquared(u),f),g=Math.pow(u.distanceToSquared(d),f),x=Math.pow(d.distanceToSquared(h),f);g<1e-4&&(g=1),m<1e-4&&(m=g),x<1e-4&&(x=g),yc.initNonuniformCatmullRom(c.x,u.x,d.x,h.x,m,g,x),bc.initNonuniformCatmullRom(c.y,u.y,d.y,h.y,m,g,x),vc.initNonuniformCatmullRom(c.z,u.z,d.z,h.z,m,g,x)}else this.curveType==="catmullrom"&&(yc.initCatmullRom(c.x,u.x,d.x,h.x,this.tension),bc.initCatmullRom(c.y,u.y,d.y,h.y,this.tension),vc.initCatmullRom(c.z,u.z,d.z,h.z,this.tension));return n.set(yc.calc(l),bc.calc(l),vc.calc(l)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(r.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let r=this.points[t];e.points.push(r.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(new P().fromArray(r))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function kh(i,e,t,n,r){let s=(n-e)*.5,o=(r-t)*.5,a=i*i,l=i*a;return(2*t-2*n+s+o)*l+(-3*t+3*n-2*s-o)*a+s*i+t}function Op(i,e){let t=1-i;return t*t*e}function Fp(i,e){return 2*(1-i)*i*e}function zp(i,e){return i*i*e}function Ss(i,e,t,n){return Op(i,e)+Fp(i,t)+zp(i,n)}function Bp(i,e){let t=1-i;return t*t*t*e}function Hp(i,e){let t=1-i;return 3*t*t*i*e}function Gp(i,e){return 3*(1-i)*i*i*e}function Vp(i,e){return i*i*i*e}function Es(i,e,t,n,r){return Bp(i,e)+Hp(i,t)+Gp(i,n)+Vp(i,r)}var Bs=class extends vn{constructor(e=new j,t=new j,n=new j,r=new j){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new j){let n=t,r=this.v0,s=this.v1,o=this.v2,a=this.v3;return n.set(Es(e,r.x,s.x,o.x,a.x),Es(e,r.y,s.y,o.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},da=class extends vn{constructor(e=new P,t=new P,n=new P,r=new P){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new P){let n=t,r=this.v0,s=this.v1,o=this.v2,a=this.v3;return n.set(Es(e,r.x,s.x,o.x,a.x),Es(e,r.y,s.y,o.y,a.y),Es(e,r.z,s.z,o.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Hs=class extends vn{constructor(e=new j,t=new j){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new j){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new j){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},fa=class extends vn{constructor(e=new P,t=new P){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new P){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new P){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Gs=class extends vn{constructor(e=new j,t=new j,n=new j){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new j){let n=t,r=this.v0,s=this.v1,o=this.v2;return n.set(Ss(e,r.x,s.x,o.x),Ss(e,r.y,s.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Vs=class extends vn{constructor(e=new P,t=new P,n=new P){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new P){let n=t,r=this.v0,s=this.v1,o=this.v2;return n.set(Ss(e,r.x,s.x,o.x),Ss(e,r.y,s.y,o.y),Ss(e,r.z,s.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ws=class extends vn{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new j){let n=t,r=this.points,s=(r.length-1)*e,o=Math.floor(s),a=s-o,l=r[o===0?o:o-1],c=r[o],h=r[o>r.length-2?r.length-1:o+1],u=r[o>r.length-3?r.length-1:o+2];return n.set(kh(a,l.x,c.x,h.x,u.x),kh(a,l.y,c.y,h.y,u.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(r.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let r=this.points[t];e.points.push(r.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let r=e.points[t];this.points.push(new j().fromArray(r))}return this}},pa=Object.freeze({__proto__:null,ArcCurve:ha,CatmullRomCurve3:Xr,CubicBezierCurve:Bs,CubicBezierCurve3:da,EllipseCurve:Wr,LineCurve:Hs,LineCurve3:fa,QuadraticBezierCurve:Gs,QuadraticBezierCurve3:Vs,SplineCurve:Ws}),ma=class extends vn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new pa[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),r=this.getCurveLengths(),s=0;for(;s<r.length;){if(r[s]>=n){let o=r[s]-n,a=this.curves[s],l=a.getLength(),c=l===0?0:1-o/l;return a.getPointAt(c,t)}s++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,r=this.curves.length;n<r;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let r=0,s=this.curves;r<s.length;r++){let o=s[r],a=o.isEllipseCurve?e*2:o.isLineCurve||o.isLineCurve3?1:o.isSplineCurve?e*o.points.length:e,l=o.getPoints(a);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(t.push(h),n=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let r=e.curves[t];this.curves.push(r.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let r=this.curves[t];e.curves.push(r.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let r=e.curves[t];this.curves.push(new pa[r.type]().fromJSON(r))}return this}},qr=class extends ma{constructor(e){super(),this.type="Path",this.currentPoint=new j,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new Hs(this.currentPoint.clone(),new j(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,r){let s=new Gs(this.currentPoint.clone(),new j(e,t),new j(n,r));return this.curves.push(s),this.currentPoint.set(n,r),this}bezierCurveTo(e,t,n,r,s,o){let a=new Bs(this.currentPoint.clone(),new j(e,t),new j(n,r),new j(s,o));return this.curves.push(a),this.currentPoint.set(s,o),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),n=new Ws(t);return this.curves.push(n),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,r,s,o){let a=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+a,t+l,n,r,s,o),this}absarc(e,t,n,r,s,o){return this.absellipse(e,t,n,n,r,s,o),this}ellipse(e,t,n,r,s,o,a,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,n,r,s,o,a,l),this}absellipse(e,t,n,r,s,o,a,l){let c=new Wr(e,t,n,r,s,o,a,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Di=class i extends Rt{constructor(e=[new j(0,-.5),new j(.5,0),new j(0,.5)],t=12,n=0,r=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:n,phiLength:r},t=Math.floor(t),r=qe(r,0,Math.PI*2);let s=[],o=[],a=[],l=[],c=[],h=1/t,u=new P,d=new j,f=new P,m=new P,g=new P,x=0,p=0;for(let y=0;y<=e.length-1;y++)switch(y){case 0:x=e[y+1].x-e[y].x,p=e[y+1].y-e[y].y,f.x=p*1,f.y=-x,f.z=p*0,g.copy(f),f.normalize(),l.push(f.x,f.y,f.z);break;case e.length-1:l.push(g.x,g.y,g.z);break;default:x=e[y+1].x-e[y].x,p=e[y+1].y-e[y].y,f.x=p*1,f.y=-x,f.z=p*0,m.copy(f),f.x+=g.x,f.y+=g.y,f.z+=g.z,f.normalize(),l.push(f.x,f.y,f.z),g.copy(m)}for(let y=0;y<=t;y++){let v=n+y*h*r,b=Math.sin(v),A=Math.cos(v);for(let w=0;w<=e.length-1;w++){u.x=e[w].x*b,u.y=e[w].y,u.z=e[w].x*A,o.push(u.x,u.y,u.z),d.x=y/t,d.y=w/(e.length-1),a.push(d.x,d.y);let C=l[3*w+0]*b,I=l[3*w+1],E=l[3*w+0]*A;c.push(C,I,E)}}for(let y=0;y<t;y++)for(let v=0;v<e.length-1;v++){let b=v+y*e.length,A=b,w=b+e.length,C=b+e.length+1,I=b+1;s.push(A,w,I),s.push(C,I,w)}this.setIndex(s),this.setAttribute("position",new Ye(o,3)),this.setAttribute("uv",new Ye(a,2)),this.setAttribute("normal",new Ye(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.points,e.segments,e.phiStart,e.phiLength)}},Xs=class i extends Di{constructor(e=1,t=1,n=4,r=8){let s=new qr;s.absarc(0,-t/2,e,Math.PI*1.5,0),s.absarc(0,t/2,e,0,Math.PI*.5),super(s.getPoints(n),r),this.type="CapsuleGeometry",this.parameters={radius:e,length:t,capSegments:n,radialSegments:r}}static fromJSON(e){return new i(e.radius,e.length,e.capSegments,e.radialSegments)}},ui=class i extends Rt{constructor(e=1,t=32,n=0,r=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:r},t=Math.max(3,t);let s=[],o=[],a=[],l=[],c=new P,h=new j;o.push(0,0,0),a.push(0,0,1),l.push(.5,.5);for(let u=0,d=3;u<=t;u++,d+=3){let f=n+u/t*r;c.x=e*Math.cos(f),c.y=e*Math.sin(f),o.push(c.x,c.y,c.z),a.push(0,0,1),h.x=(o[d]/e+1)/2,h.y=(o[d+1]/e+1)/2,l.push(h.x,h.y)}for(let u=1;u<=t;u++)s.push(u,u+1,0);this.setIndex(s),this.setAttribute("position",new Ye(o,3)),this.setAttribute("normal",new Ye(a,3)),this.setAttribute("uv",new Ye(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.segments,e.thetaStart,e.thetaLength)}},kt=class i extends Rt{constructor(e=1,t=1,n=1,r=32,s=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:r,heightSegments:s,openEnded:o,thetaStart:a,thetaLength:l};let c=this;r=Math.floor(r),s=Math.floor(s);let h=[],u=[],d=[],f=[],m=0,g=[],x=n/2,p=0;y(),o===!1&&(e>0&&v(!0),t>0&&v(!1)),this.setIndex(h),this.setAttribute("position",new Ye(u,3)),this.setAttribute("normal",new Ye(d,3)),this.setAttribute("uv",new Ye(f,2));function y(){let b=new P,A=new P,w=0,C=(t-e)/n;for(let I=0;I<=s;I++){let E=[],M=I/s,k=M*(t-e)+e;for(let B=0;B<=r;B++){let O=B/r,H=O*l+a,K=Math.sin(H),G=Math.cos(H);A.x=k*K,A.y=-M*n+x,A.z=k*G,u.push(A.x,A.y,A.z),b.set(K,C,G).normalize(),d.push(b.x,b.y,b.z),f.push(O,1-M),E.push(m++)}g.push(E)}for(let I=0;I<r;I++)for(let E=0;E<s;E++){let M=g[E][I],k=g[E+1][I],B=g[E+1][I+1],O=g[E][I+1];(e>0||E!==0)&&(h.push(M,k,O),w+=3),(t>0||E!==s-1)&&(h.push(k,B,O),w+=3)}c.addGroup(p,w,0),p+=w}function v(b){let A=m,w=new j,C=new P,I=0,E=b===!0?e:t,M=b===!0?1:-1;for(let B=1;B<=r;B++)u.push(0,x*M,0),d.push(0,M,0),f.push(.5,.5),m++;let k=m;for(let B=0;B<=r;B++){let H=B/r*l+a,K=Math.cos(H),G=Math.sin(H);C.x=E*G,C.y=x*M,C.z=E*K,u.push(C.x,C.y,C.z),d.push(0,M,0),w.x=K*.5+.5,w.y=G*.5*M+.5,f.push(w.x,w.y),m++}for(let B=0;B<r;B++){let O=A+B,H=k+B;b===!0?h.push(H,H+1,O):h.push(H+1,H,O),I+=3}c.addGroup(p,I,b===!0?1:2),p+=I}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},hi=class i extends kt{constructor(e=1,t=1,n=32,r=1,s=!1,o=0,a=Math.PI*2){super(0,e,t,n,r,s,o,a),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:r,openEnded:s,thetaStart:o,thetaLength:a}}static fromJSON(e){return new i(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},qs=class i extends Rt{constructor(e=[],t=[],n=1,r=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:n,detail:r};let s=[],o=[];a(r),c(n),h(),this.setAttribute("position",new Ye(s,3)),this.setAttribute("normal",new Ye(s.slice(),3)),this.setAttribute("uv",new Ye(o,2)),r===0?this.computeVertexNormals():this.normalizeNormals();function a(y){let v=new P,b=new P,A=new P;for(let w=0;w<t.length;w+=3)f(t[w+0],v),f(t[w+1],b),f(t[w+2],A),l(v,b,A,y)}function l(y,v,b,A){let w=A+1,C=[];for(let I=0;I<=w;I++){C[I]=[];let E=y.clone().lerp(b,I/w),M=v.clone().lerp(b,I/w),k=w-I;for(let B=0;B<=k;B++)B===0&&I===w?C[I][B]=E:C[I][B]=E.clone().lerp(M,B/k)}for(let I=0;I<w;I++)for(let E=0;E<2*(w-I)-1;E++){let M=Math.floor(E/2);E%2===0?(d(C[I][M+1]),d(C[I+1][M]),d(C[I][M])):(d(C[I][M+1]),d(C[I+1][M+1]),d(C[I+1][M]))}}function c(y){let v=new P;for(let b=0;b<s.length;b+=3)v.x=s[b+0],v.y=s[b+1],v.z=s[b+2],v.normalize().multiplyScalar(y),s[b+0]=v.x,s[b+1]=v.y,s[b+2]=v.z}function h(){let y=new P;for(let v=0;v<s.length;v+=3){y.x=s[v+0],y.y=s[v+1],y.z=s[v+2];let b=x(y)/2/Math.PI+.5,A=p(y)/Math.PI+.5;o.push(b,1-A)}m(),u()}function u(){for(let y=0;y<o.length;y+=6){let v=o[y+0],b=o[y+2],A=o[y+4],w=Math.max(v,b,A),C=Math.min(v,b,A);w>.9&&C<.1&&(v<.2&&(o[y+0]+=1),b<.2&&(o[y+2]+=1),A<.2&&(o[y+4]+=1))}}function d(y){s.push(y.x,y.y,y.z)}function f(y,v){let b=y*3;v.x=e[b+0],v.y=e[b+1],v.z=e[b+2]}function m(){let y=new P,v=new P,b=new P,A=new P,w=new j,C=new j,I=new j;for(let E=0,M=0;E<s.length;E+=9,M+=6){y.set(s[E+0],s[E+1],s[E+2]),v.set(s[E+3],s[E+4],s[E+5]),b.set(s[E+6],s[E+7],s[E+8]),w.set(o[M+0],o[M+1]),C.set(o[M+2],o[M+3]),I.set(o[M+4],o[M+5]),A.copy(y).add(v).add(b).divideScalar(3);let k=x(A);g(w,M+0,y,k),g(C,M+2,v,k),g(I,M+4,b,k)}}function g(y,v,b,A){A<0&&y.x===1&&(o[v]=y.x-1),b.x===0&&b.z===0&&(o[v]=A/2/Math.PI+.5)}function x(y){return Math.atan2(y.z,-y.x)}function p(y){return Math.atan2(-y.y,Math.sqrt(y.x*y.x+y.z*y.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.vertices,e.indices,e.radius,e.details)}};var On=class extends qr{constructor(e){super(e),this.uuid=Jr(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,r=this.holes.length;n<r;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let r=e.holes[t];this.holes.push(r.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let r=this.holes[t];e.holes.push(r.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let r=e.holes[t];this.holes.push(new qr().fromJSON(r))}return this}},Wp={triangulate:function(i,e,t=2){let n=e&&e.length,r=n?e[0]*t:i.length,s=Pd(i,0,r,t,!0),o=[];if(!s||s.next===s.prev)return o;let a,l,c,h,u,d,f;if(n&&(s=Zp(i,e,s,t)),i.length>80*t){a=c=i[0],l=h=i[1];for(let m=t;m<r;m+=t)u=i[m],d=i[m+1],u<a&&(a=u),d<l&&(l=d),u>c&&(c=u),d>h&&(h=d);f=Math.max(c-a,h-l),f=f!==0?32767/f:0}return Ys(s,o,t,a,l,f,0),o}};function Pd(i,e,t,n,r){let s,o;if(r===o0(i,e,t,n)>0)for(s=e;s<t;s+=n)o=Lh(s,i[s],i[s+1],o);else for(s=t-n;s>=e;s-=n)o=Lh(s,i[s],i[s+1],o);return o&&yl(o,o.next)&&(Zs(o),o=o.next),o}function or(i,e){if(!i)return i;e||(e=i);let t=i,n;do if(n=!1,!t.steiner&&(yl(t,t.next)||_t(t.prev,t,t.next)===0)){if(Zs(t),t=e=t.prev,t===t.next)break;n=!0}else t=t.next;while(n||t!==e);return e}function Ys(i,e,t,n,r,s,o){if(!i)return;!o&&s&&e0(i,n,r,s);let a=i,l,c;for(;i.prev!==i.next;){if(l=i.prev,c=i.next,s?qp(i,n,r,s):Xp(i)){e.push(l.i/t|0),e.push(i.i/t|0),e.push(c.i/t|0),Zs(i),i=c.next,a=c.next;continue}if(i=c,i===a){o?o===1?(i=Yp(or(i),e,t),Ys(i,e,t,n,r,s,2)):o===2&&Kp(i,e,t,n,r,s):Ys(or(i),e,t,n,r,s,1);break}}}function Xp(i){let e=i.prev,t=i,n=i.next;if(_t(e,t,n)>=0)return!1;let r=e.x,s=t.x,o=n.x,a=e.y,l=t.y,c=n.y,h=r<s?r<o?r:o:s<o?s:o,u=a<l?a<c?a:c:l<c?l:c,d=r>s?r>o?r:o:s>o?s:o,f=a>l?a>c?a:c:l>c?l:c,m=n.next;for(;m!==e;){if(m.x>=h&&m.x<=d&&m.y>=u&&m.y<=f&&Fr(r,a,s,l,o,c,m.x,m.y)&&_t(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function qp(i,e,t,n){let r=i.prev,s=i,o=i.next;if(_t(r,s,o)>=0)return!1;let a=r.x,l=s.x,c=o.x,h=r.y,u=s.y,d=o.y,f=a<l?a<c?a:c:l<c?l:c,m=h<u?h<d?h:d:u<d?u:d,g=a>l?a>c?a:c:l>c?l:c,x=h>u?h>d?h:d:u>d?u:d,p=Rc(f,m,e,t,n),y=Rc(g,x,e,t,n),v=i.prevZ,b=i.nextZ;for(;v&&v.z>=p&&b&&b.z<=y;){if(v.x>=f&&v.x<=g&&v.y>=m&&v.y<=x&&v!==r&&v!==o&&Fr(a,h,l,u,c,d,v.x,v.y)&&_t(v.prev,v,v.next)>=0||(v=v.prevZ,b.x>=f&&b.x<=g&&b.y>=m&&b.y<=x&&b!==r&&b!==o&&Fr(a,h,l,u,c,d,b.x,b.y)&&_t(b.prev,b,b.next)>=0))return!1;b=b.nextZ}for(;v&&v.z>=p;){if(v.x>=f&&v.x<=g&&v.y>=m&&v.y<=x&&v!==r&&v!==o&&Fr(a,h,l,u,c,d,v.x,v.y)&&_t(v.prev,v,v.next)>=0)return!1;v=v.prevZ}for(;b&&b.z<=y;){if(b.x>=f&&b.x<=g&&b.y>=m&&b.y<=x&&b!==r&&b!==o&&Fr(a,h,l,u,c,d,b.x,b.y)&&_t(b.prev,b,b.next)>=0)return!1;b=b.nextZ}return!0}function Yp(i,e,t){let n=i;do{let r=n.prev,s=n.next.next;!yl(r,s)&&kd(r,n,n.next,s)&&Ks(r,s)&&Ks(s,r)&&(e.push(r.i/t|0),e.push(n.i/t|0),e.push(s.i/t|0),Zs(n),Zs(n.next),n=i=s),n=n.next}while(n!==i);return or(n)}function Kp(i,e,t,n,r,s){let o=i;do{let a=o.next.next;for(;a!==o.prev;){if(o.i!==a.i&&i0(o,a)){let l=Ld(o,a);o=or(o,o.next),l=or(l,l.next),Ys(o,e,t,n,r,s,0),Ys(l,e,t,n,r,s,0);return}a=a.next}o=o.next}while(o!==i)}function Zp(i,e,t,n){let r=[],s,o,a,l,c;for(s=0,o=e.length;s<o;s++)a=e[s]*n,l=s<o-1?e[s+1]*n:i.length,c=Pd(i,a,l,n,!1),c===c.next&&(c.steiner=!0),r.push(n0(c));for(r.sort($p),s=0;s<r.length;s++)t=Jp(r[s],t);return t}function $p(i,e){return i.x-e.x}function Jp(i,e){let t=jp(i,e);if(!t)return e;let n=Ld(t,i);return or(n,n.next),or(t,t.next)}function jp(i,e){let t=e,n=-1/0,r,s=i.x,o=i.y;do{if(o<=t.y&&o>=t.next.y&&t.next.y!==t.y){let d=t.x+(o-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(d<=s&&d>n&&(n=d,r=t.x<t.next.x?t:t.next,d===s))return r}t=t.next}while(t!==e);if(!r)return null;let a=r,l=r.x,c=r.y,h=1/0,u;t=r;do s>=t.x&&t.x>=l&&s!==t.x&&Fr(o<c?s:n,o,l,c,o<c?n:s,o,t.x,t.y)&&(u=Math.abs(o-t.y)/(s-t.x),Ks(t,i)&&(u<h||u===h&&(t.x>r.x||t.x===r.x&&Qp(r,t)))&&(r=t,h=u)),t=t.next;while(t!==a);return r}function Qp(i,e){return _t(i.prev,i,e.prev)<0&&_t(e.next,i,i.next)<0}function e0(i,e,t,n){let r=i;do r.z===0&&(r.z=Rc(r.x,r.y,e,t,n)),r.prevZ=r.prev,r.nextZ=r.next,r=r.next;while(r!==i);r.prevZ.nextZ=null,r.prevZ=null,t0(r)}function t0(i){let e,t,n,r,s,o,a,l,c=1;do{for(t=i,i=null,s=null,o=0;t;){for(o++,n=t,a=0,e=0;e<c&&(a++,n=n.nextZ,!!n);e++);for(l=c;a>0||l>0&&n;)a!==0&&(l===0||!n||t.z<=n.z)?(r=t,t=t.nextZ,a--):(r=n,n=n.nextZ,l--),s?s.nextZ=r:i=r,r.prevZ=s,s=r;t=n}s.nextZ=null,c*=2}while(o>1);return i}function Rc(i,e,t,n,r){return i=(i-t)*r|0,e=(e-n)*r|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,i|e<<1}function n0(i){let e=i,t=i;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==i);return t}function Fr(i,e,t,n,r,s,o,a){return(r-o)*(e-a)>=(i-o)*(s-a)&&(i-o)*(n-a)>=(t-o)*(e-a)&&(t-o)*(s-a)>=(r-o)*(n-a)}function i0(i,e){return i.next.i!==e.i&&i.prev.i!==e.i&&!r0(i,e)&&(Ks(i,e)&&Ks(e,i)&&s0(i,e)&&(_t(i.prev,i,e.prev)||_t(i,e.prev,e))||yl(i,e)&&_t(i.prev,i,i.next)>0&&_t(e.prev,e,e.next)>0)}function _t(i,e,t){return(e.y-i.y)*(t.x-e.x)-(e.x-i.x)*(t.y-e.y)}function yl(i,e){return i.x===e.x&&i.y===e.y}function kd(i,e,t,n){let r=jo(_t(i,e,t)),s=jo(_t(i,e,n)),o=jo(_t(t,n,i)),a=jo(_t(t,n,e));return!!(r!==s&&o!==a||r===0&&Jo(i,t,e)||s===0&&Jo(i,n,e)||o===0&&Jo(t,i,n)||a===0&&Jo(t,e,n))}function Jo(i,e,t){return e.x<=Math.max(i.x,t.x)&&e.x>=Math.min(i.x,t.x)&&e.y<=Math.max(i.y,t.y)&&e.y>=Math.min(i.y,t.y)}function jo(i){return i>0?1:i<0?-1:0}function r0(i,e){let t=i;do{if(t.i!==i.i&&t.next.i!==i.i&&t.i!==e.i&&t.next.i!==e.i&&kd(t,t.next,i,e))return!0;t=t.next}while(t!==i);return!1}function Ks(i,e){return _t(i.prev,i,i.next)<0?_t(i,e,i.next)>=0&&_t(i,i.prev,e)>=0:_t(i,e,i.prev)<0||_t(i,i.next,e)<0}function s0(i,e){let t=i,n=!1,r=(i.x+e.x)/2,s=(i.y+e.y)/2;do t.y>s!=t.next.y>s&&t.next.y!==t.y&&r<(t.next.x-t.x)*(s-t.y)/(t.next.y-t.y)+t.x&&(n=!n),t=t.next;while(t!==i);return n}function Ld(i,e){let t=new Cc(i.i,i.x,i.y),n=new Cc(e.i,e.x,e.y),r=i.next,s=e.prev;return i.next=e,e.prev=i,t.next=r,r.prev=t,n.next=t,t.prev=n,s.next=n,n.prev=s,n}function Lh(i,e,t,n){let r=new Cc(i,e,t);return n?(r.next=n.next,r.prev=n,n.next.prev=r,n.next=r):(r.prev=r,r.next=r),r}function Zs(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function Cc(i,e,t){this.i=i,this.x=e,this.y=t,this.prev=null,this.next=null,this.z=0,this.prevZ=null,this.nextZ=null,this.steiner=!1}function o0(i,e,t,n){let r=0;for(let s=e,o=t-n;s<t;s+=n)r+=(i[o]-i[s])*(i[s+1]+i[o+1]),o=s;return r}var si=class i{static area(e){let t=e.length,n=0;for(let r=t-1,s=0;s<t;r=s++)n+=e[r].x*e[s].y-e[s].x*e[r].y;return n*.5}static isClockWise(e){return i.area(e)<0}static triangulateShape(e,t){let n=[],r=[],s=[];Dh(e),Nh(n,e);let o=e.length;t.forEach(Dh);for(let l=0;l<t.length;l++)r.push(o),o+=t[l].length,Nh(n,t[l]);let a=Wp.triangulate(n,r);for(let l=0;l<a.length;l+=3)s.push(a.slice(l,l+3));return s}};function Dh(i){let e=i.length;e>2&&i[e-1].equals(i[0])&&i.pop()}function Nh(i,e){for(let t=0;t<e.length;t++)i.push(e[t].x),i.push(e[t].y)}var $s=class i extends Rt{constructor(e=new On([new j(.5,.5),new j(-.5,.5),new j(-.5,-.5),new j(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let n=this,r=[],s=[];for(let a=0,l=e.length;a<l;a++){let c=e[a];o(c)}this.setAttribute("position",new Ye(r,3)),this.setAttribute("uv",new Ye(s,2)),this.computeVertexNormals();function o(a){let l=[],c=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,u=t.depth!==void 0?t.depth:1,d=t.bevelEnabled!==void 0?t.bevelEnabled:!0,f=t.bevelThickness!==void 0?t.bevelThickness:.2,m=t.bevelSize!==void 0?t.bevelSize:f-.1,g=t.bevelOffset!==void 0?t.bevelOffset:0,x=t.bevelSegments!==void 0?t.bevelSegments:3,p=t.extrudePath,y=t.UVGenerator!==void 0?t.UVGenerator:a0,v,b=!1,A,w,C,I;p&&(v=p.getSpacedPoints(h),b=!0,d=!1,A=p.computeFrenetFrames(h,!1),w=new P,C=new P,I=new P),d||(x=0,f=0,m=0,g=0);let E=a.extractPoints(c),M=E.shape,k=E.holes;if(!si.isClockWise(M)){M=M.reverse();for(let $=0,ie=k.length;$<ie;$++){let R=k[$];si.isClockWise(R)&&(k[$]=R.reverse())}}let O=si.triangulateShape(M,k),H=M;for(let $=0,ie=k.length;$<ie;$++){let R=k[$];M=M.concat(R)}function K($,ie,R){return ie||console.error("THREE.ExtrudeGeometry: vec does not exist"),$.clone().addScaledVector(ie,R)}let G=M.length,ne=O.length;function V($,ie,R){let Te,Q,xe,se=$.x-ie.x,De=$.y-ie.y,fe=R.x-$.x,T=R.y-$.y,_=se*se+De*De,U=se*T-De*fe;if(Math.abs(U)>Number.EPSILON){let X=Math.sqrt(_),J=Math.sqrt(fe*fe+T*T),q=ie.x-De/X,we=ie.y+se/X,ce=R.x-T/J,ge=R.y+fe/J,Ke=((ce-q)*T-(ge-we)*fe)/(se*T-De*fe);Te=q+se*Ke-$.x,Q=we+De*Ke-$.y;let te=Te*Te+Q*Q;if(te<=2)return new j(Te,Q);xe=Math.sqrt(te/2)}else{let X=!1;se>Number.EPSILON?fe>Number.EPSILON&&(X=!0):se<-Number.EPSILON?fe<-Number.EPSILON&&(X=!0):Math.sign(De)===Math.sign(T)&&(X=!0),X?(Te=-De,Q=se,xe=Math.sqrt(_)):(Te=se,Q=De,xe=Math.sqrt(_/2))}return new j(Te/xe,Q/xe)}let ae=[];for(let $=0,ie=H.length,R=ie-1,Te=$+1;$<ie;$++,R++,Te++)R===ie&&(R=0),Te===ie&&(Te=0),ae[$]=V(H[$],H[R],H[Te]);let me=[],_e,He=ae.concat();for(let $=0,ie=k.length;$<ie;$++){let R=k[$];_e=[];for(let Te=0,Q=R.length,xe=Q-1,se=Te+1;Te<Q;Te++,xe++,se++)xe===Q&&(xe=0),se===Q&&(se=0),_e[Te]=V(R[Te],R[xe],R[se]);me.push(_e),He=He.concat(_e)}for(let $=0;$<x;$++){let ie=$/x,R=f*Math.cos(ie*Math.PI/2),Te=m*Math.sin(ie*Math.PI/2)+g;for(let Q=0,xe=H.length;Q<xe;Q++){let se=K(H[Q],ae[Q],Te);oe(se.x,se.y,-R)}for(let Q=0,xe=k.length;Q<xe;Q++){let se=k[Q];_e=me[Q];for(let De=0,fe=se.length;De<fe;De++){let T=K(se[De],_e[De],Te);oe(T.x,T.y,-R)}}}let st=m+g;for(let $=0;$<G;$++){let ie=d?K(M[$],He[$],st):M[$];b?(C.copy(A.normals[0]).multiplyScalar(ie.x),w.copy(A.binormals[0]).multiplyScalar(ie.y),I.copy(v[0]).add(C).add(w),oe(I.x,I.y,I.z)):oe(ie.x,ie.y,0)}for(let $=1;$<=h;$++)for(let ie=0;ie<G;ie++){let R=d?K(M[ie],He[ie],st):M[ie];b?(C.copy(A.normals[$]).multiplyScalar(R.x),w.copy(A.binormals[$]).multiplyScalar(R.y),I.copy(v[$]).add(C).add(w),oe(I.x,I.y,I.z)):oe(R.x,R.y,u/h*$)}for(let $=x-1;$>=0;$--){let ie=$/x,R=f*Math.cos(ie*Math.PI/2),Te=m*Math.sin(ie*Math.PI/2)+g;for(let Q=0,xe=H.length;Q<xe;Q++){let se=K(H[Q],ae[Q],Te);oe(se.x,se.y,u+R)}for(let Q=0,xe=k.length;Q<xe;Q++){let se=k[Q];_e=me[Q];for(let De=0,fe=se.length;De<fe;De++){let T=K(se[De],_e[De],Te);b?oe(T.x,T.y+v[h-1].y,v[h-1].x+R):oe(T.x,T.y,u+R)}}}Y(),re();function Y(){let $=r.length/3;if(d){let ie=0,R=G*ie;for(let Te=0;Te<ne;Te++){let Q=O[Te];Ie(Q[2]+R,Q[1]+R,Q[0]+R)}ie=h+x*2,R=G*ie;for(let Te=0;Te<ne;Te++){let Q=O[Te];Ie(Q[0]+R,Q[1]+R,Q[2]+R)}}else{for(let ie=0;ie<ne;ie++){let R=O[ie];Ie(R[2],R[1],R[0])}for(let ie=0;ie<ne;ie++){let R=O[ie];Ie(R[0]+G*h,R[1]+G*h,R[2]+G*h)}}n.addGroup($,r.length/3-$,0)}function re(){let $=r.length/3,ie=0;Ee(H,ie),ie+=H.length;for(let R=0,Te=k.length;R<Te;R++){let Q=k[R];Ee(Q,ie),ie+=Q.length}n.addGroup($,r.length/3-$,1)}function Ee($,ie){let R=$.length;for(;--R>=0;){let Te=R,Q=R-1;Q<0&&(Q=$.length-1);for(let xe=0,se=h+x*2;xe<se;xe++){let De=G*xe,fe=G*(xe+1),T=ie+Te+De,_=ie+Q+De,U=ie+Q+fe,X=ie+Te+fe;ze(T,_,U,X)}}}function oe($,ie,R){l.push($),l.push(ie),l.push(R)}function Ie($,ie,R){Ne($),Ne(ie),Ne(R);let Te=r.length/3,Q=y.generateTopUV(n,r,Te-3,Te-2,Te-1);je(Q[0]),je(Q[1]),je(Q[2])}function ze($,ie,R,Te){Ne($),Ne(ie),Ne(Te),Ne(ie),Ne(R),Ne(Te);let Q=r.length/3,xe=y.generateSideWallUV(n,r,Q-6,Q-3,Q-2,Q-1);je(xe[0]),je(xe[1]),je(xe[3]),je(xe[1]),je(xe[2]),je(xe[3])}function Ne($){r.push(l[$*3+0]),r.push(l[$*3+1]),r.push(l[$*3+2])}function je($){s.push($.x),s.push($.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes,n=this.parameters.options;return l0(t,n,e)}static fromJSON(e,t){let n=[];for(let s=0,o=e.shapes.length;s<o;s++){let a=t[e.shapes[s]];n.push(a)}let r=e.options.extrudePath;return r!==void 0&&(e.options.extrudePath=new pa[r.type]().fromJSON(r)),new i(n,e.options)}},a0={generateTopUV:function(i,e,t,n,r){let s=e[t*3],o=e[t*3+1],a=e[n*3],l=e[n*3+1],c=e[r*3],h=e[r*3+1];return[new j(s,o),new j(a,l),new j(c,h)]},generateSideWallUV:function(i,e,t,n,r,s){let o=e[t*3],a=e[t*3+1],l=e[t*3+2],c=e[n*3],h=e[n*3+1],u=e[n*3+2],d=e[r*3],f=e[r*3+1],m=e[r*3+2],g=e[s*3],x=e[s*3+1],p=e[s*3+2];return Math.abs(a-h)<Math.abs(o-c)?[new j(o,1-l),new j(c,1-u),new j(d,1-m),new j(g,1-p)]:[new j(a,1-l),new j(h,1-u),new j(f,1-m),new j(x,1-p)]}};function l0(i,e,t){if(t.shapes=[],Array.isArray(i))for(let n=0,r=i.length;n<r;n++){let s=i[n];t.shapes.push(s.uuid)}else t.shapes.push(i.uuid);return t.options=Object.assign({},e),e.extrudePath!==void 0&&(t.options.extrudePath=e.extrudePath.toJSON()),t}var Xt=class i extends qs{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,r=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],s=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(r,s,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}},Js=class i extends qs{constructor(e=1,t=0){let n=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],r=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(n,r,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}},sn=class i extends Rt{constructor(e=1,t=1,n=1,r=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let s=e/2,o=t/2,a=Math.floor(n),l=Math.floor(r),c=a+1,h=l+1,u=e/a,d=t/l,f=[],m=[],g=[],x=[];for(let p=0;p<h;p++){let y=p*d-o;for(let v=0;v<c;v++){let b=v*u-s;m.push(b,-y,0),g.push(0,0,1),x.push(v/a),x.push(1-p/l)}}for(let p=0;p<l;p++)for(let y=0;y<a;y++){let v=y+c*p,b=y+c*(p+1),A=y+1+c*(p+1),w=y+1+c*p;f.push(v,b,w),f.push(b,A,w)}this.setIndex(f),this.setAttribute("position",new Ye(m,3)),this.setAttribute("normal",new Ye(g,3)),this.setAttribute("uv",new Ye(x,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.widthSegments,e.heightSegments)}};var ar=class i extends Rt{constructor(e=new On([new j(0,.5),new j(-.5,-.5),new j(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let n=[],r=[],s=[],o=[],a=0,l=0;if(Array.isArray(e)===!1)c(e);else for(let h=0;h<e.length;h++)c(e[h]),this.addGroup(a,l,h),a+=l,l=0;this.setIndex(n),this.setAttribute("position",new Ye(r,3)),this.setAttribute("normal",new Ye(s,3)),this.setAttribute("uv",new Ye(o,2));function c(h){let u=r.length/3,d=h.extractPoints(t),f=d.shape,m=d.holes;si.isClockWise(f)===!1&&(f=f.reverse());for(let x=0,p=m.length;x<p;x++){let y=m[x];si.isClockWise(y)===!0&&(m[x]=y.reverse())}let g=si.triangulateShape(f,m);for(let x=0,p=m.length;x<p;x++){let y=m[x];f=f.concat(y)}for(let x=0,p=f.length;x<p;x++){let y=f[x];r.push(y.x,y.y,0),s.push(0,0,1),o.push(y.x,y.y)}for(let x=0,p=g.length;x<p;x++){let y=g[x],v=y[0]+u,b=y[1]+u,A=y[2]+u;n.push(v,b,A),l+=3}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes;return c0(t,e)}static fromJSON(e,t){let n=[];for(let r=0,s=e.shapes.length;r<s;r++){let o=t[e.shapes[r]];n.push(o)}return new i(n,e.curveSegments)}};function c0(i,e){if(e.shapes=[],Array.isArray(i))for(let t=0,n=i.length;t<n;t++){let r=i[t];e.shapes.push(r.uuid)}else e.shapes.push(i.uuid);return e}var wn=class i extends Rt{constructor(e=1,t=32,n=16,r=0,s=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:s,thetaStart:o,thetaLength:a},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let l=Math.min(o+a,Math.PI),c=0,h=[],u=new P,d=new P,f=[],m=[],g=[],x=[];for(let p=0;p<=n;p++){let y=[],v=p/n,b=0;p===0&&o===0?b=.5/t:p===n&&l===Math.PI&&(b=-.5/t);for(let A=0;A<=t;A++){let w=A/t;u.x=-e*Math.cos(r+w*s)*Math.sin(o+v*a),u.y=e*Math.cos(o+v*a),u.z=e*Math.sin(r+w*s)*Math.sin(o+v*a),m.push(u.x,u.y,u.z),d.copy(u).normalize(),g.push(d.x,d.y,d.z),x.push(w+b,1-v),y.push(c++)}h.push(y)}for(let p=0;p<n;p++)for(let y=0;y<t;y++){let v=h[p][y+1],b=h[p][y],A=h[p+1][y],w=h[p+1][y+1];(p!==0||o>0)&&f.push(v,b,w),(p!==n-1||l<Math.PI)&&f.push(b,A,w)}this.setIndex(f),this.setAttribute("position",new Ye(m,3)),this.setAttribute("normal",new Ye(g,3)),this.setAttribute("uv",new Ye(x,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var di=class i extends Rt{constructor(e=1,t=.4,n=12,r=48,s=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:r,arc:s},n=Math.floor(n),r=Math.floor(r);let o=[],a=[],l=[],c=[],h=new P,u=new P,d=new P;for(let f=0;f<=n;f++)for(let m=0;m<=r;m++){let g=m/r*s,x=f/n*Math.PI*2;u.x=(e+t*Math.cos(x))*Math.cos(g),u.y=(e+t*Math.cos(x))*Math.sin(g),u.z=t*Math.sin(x),a.push(u.x,u.y,u.z),h.x=e*Math.cos(g),h.y=e*Math.sin(g),d.subVectors(u,h).normalize(),l.push(d.x,d.y,d.z),c.push(m/r),c.push(f/n)}for(let f=1;f<=n;f++)for(let m=1;m<=r;m++){let g=(r+1)*f+m-1,x=(r+1)*(f-1)+m-1,p=(r+1)*(f-1)+m,y=(r+1)*f+m;o.push(g,x,y),o.push(x,p,y)}this.setIndex(o),this.setAttribute("position",new Ye(a,3)),this.setAttribute("normal",new Ye(l,3)),this.setAttribute("uv",new Ye(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}};var js=class i extends Rt{constructor(e=new Vs(new P(-1,-1,0),new P(-1,1,0),new P(1,1,0)),t=64,n=1,r=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:e,tubularSegments:t,radius:n,radialSegments:r,closed:s};let o=e.computeFrenetFrames(t,s);this.tangents=o.tangents,this.normals=o.normals,this.binormals=o.binormals;let a=new P,l=new P,c=new j,h=new P,u=[],d=[],f=[],m=[];g(),this.setIndex(m),this.setAttribute("position",new Ye(u,3)),this.setAttribute("normal",new Ye(d,3)),this.setAttribute("uv",new Ye(f,2));function g(){for(let v=0;v<t;v++)x(v);x(s===!1?t:0),y(),p()}function x(v){h=e.getPointAt(v/t,h);let b=o.normals[v],A=o.binormals[v];for(let w=0;w<=r;w++){let C=w/r*Math.PI*2,I=Math.sin(C),E=-Math.cos(C);l.x=E*b.x+I*A.x,l.y=E*b.y+I*A.y,l.z=E*b.z+I*A.z,l.normalize(),d.push(l.x,l.y,l.z),a.x=h.x+n*l.x,a.y=h.y+n*l.y,a.z=h.z+n*l.z,u.push(a.x,a.y,a.z)}}function p(){for(let v=1;v<=t;v++)for(let b=1;b<=r;b++){let A=(r+1)*(v-1)+(b-1),w=(r+1)*v+(b-1),C=(r+1)*v+b,I=(r+1)*(v-1)+b;m.push(A,w,I),m.push(w,C,I)}}function y(){for(let v=0;v<=t;v++)for(let b=0;b<=r;b++)c.x=v/t,c.y=b/r,f.push(c.x,c.y)}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(e){return new i(new pa[e.path.type]().fromJSON(e.path),e.tubularSegments,e.radius,e.radialSegments,e.closed)}};var fi=class extends Xn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Re(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Re(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=xl,this.normalScale=new j(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Gt,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var Yr=class extends Xn{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Re(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Re(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=xl,this.normalScale=new j(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Gt,this.combine=Na,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},ga=class extends Xn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=md,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},xa=class extends Xn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Qo(i,e,t){return!i||!t&&i.constructor===e?i:typeof e.BYTES_PER_ELEMENT=="number"?new e(i):Array.prototype.slice.call(i)}function u0(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}var lr=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r!==void 0?r:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],s=t[n-1];n:{e:{let o;t:{i:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<s)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(s=r,r=t[++n],e<r)break e}o=t.length;break t}if(!(e>=s)){let a=t[1];e<a&&(n=2,s=a);for(let l=n-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(r=s,s=t[--n-1],e>=s)break e}o=n,n=0;break t}break n}for(;n<o;){let a=n+o>>>1;e<t[a]?o=a:n=a+1}if(r=t[n],s=t[n-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,s,r)}return this.interpolate_(n,s,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,s=e*r;for(let o=0;o!==r;++o)t[o]=n[s+o];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},ya=class extends lr{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Mc,endingEnd:Mc}}intervalChanged_(e,t,n){let r=this.parameterPositions,s=e-2,o=e+1,a=r[s],l=r[o];if(a===void 0)switch(this.getSettings_().endingStart){case Sc:s=e,a=2*t-n;break;case Ec:s=r.length-2,a=t+r[s]-r[s+1];break;default:s=e,a=n}if(l===void 0)switch(this.getSettings_().endingEnd){case Sc:o=e,l=2*n-t;break;case Ec:o=1,l=n+r[1]-r[0];break;default:o=e-1,l=t}let c=(n-t)*.5,h=this.valueSize;this._weightPrev=c/(t-a),this._weightNext=c/(l-n),this._offsetPrev=s*h,this._offsetNext=o*h}interpolate_(e,t,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,m=(n-t)/(r-t),g=m*m,x=g*m,p=-d*x+2*d*g-d*m,y=(1+d)*x+(-1.5-2*d)*g+(-.5+d)*m+1,v=(-1-f)*x+(1.5+f)*g+.5*m,b=f*x-f*g;for(let A=0;A!==a;++A)s[A]=p*o[h+A]+y*o[c+A]+v*o[l+A]+b*o[u+A];return s}},ba=class extends lr{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=(n-t)/(r-t),u=1-h;for(let d=0;d!==a;++d)s[d]=o[c+d]*u+o[l+d]*h;return s}},va=class extends lr{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},Tn=class{constructor(e,t,n,r){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Qo(t,this.TimeBufferType),this.values=Qo(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Qo(e.times,Array),values:Qo(e.values,Array)};let r=e.getInterpolation();r!==e.DefaultInterpolation&&(n.interpolation=r)}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new va(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new ba(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new ya(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case ws:t=this.InterpolantFactoryMethodDiscrete;break;case ra:t=this.InterpolantFactoryMethodLinear;break;case ea:t=this.InterpolantFactoryMethodSmooth;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return console.warn("THREE.KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ws;case this.InterpolantFactoryMethodLinear:return ra;case this.InterpolantFactoryMethodSmooth:return ea}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e}return this}trim(e,t){let n=this.times,r=n.length,s=0,o=r-1;for(;s!==r&&n[s]<e;)++s;for(;o!==-1&&n[o]>t;)--o;if(++o,s!==0||o!==r){s>=o&&(o=Math.max(o,1),s=o-1);let a=this.getValueSize();this.times=n.slice(s,o),this.values=this.values.slice(s*a,o*a)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,r=this.values,s=n.length;s===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==s;a++){let l=n[a];if(typeof l=="number"&&isNaN(l)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,a,l),e=!1;break}if(o!==null&&o>l){console.error("THREE.KeyframeTrack: Out of order keys.",this,a,l,o),e=!1;break}o=l}if(r!==void 0&&u0(r))for(let a=0,l=r.length;a!==l;++a){let c=r[a];if(isNaN(c)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,a,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===ea,s=e.length-1,o=1;for(let a=1;a<s;++a){let l=!1,c=e[a],h=e[a+1];if(c!==h&&(a!==1||c!==e[0]))if(r)l=!0;else{let u=a*n,d=u-n,f=u+n;for(let m=0;m!==n;++m){let g=t[u+m];if(g!==t[d+m]||g!==t[f+m]){l=!0;break}}}if(l){if(a!==o){e[o]=e[a];let u=a*n,d=o*n;for(let f=0;f!==n;++f)t[d+f]=t[u+f]}++o}}if(s>0){e[o]=e[s];for(let a=s*n,l=o*n,c=0;c!==n;++c)t[l+c]=t[a+c];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,r=new n(this.name,e,t);return r.createInterpolant=this.createInterpolant,r}};Tn.prototype.TimeBufferType=Float32Array;Tn.prototype.ValueBufferType=Float32Array;Tn.prototype.DefaultInterpolation=ra;var Ni=class extends Tn{constructor(e,t,n){super(e,t,n)}};Ni.prototype.ValueTypeName="bool";Ni.prototype.ValueBufferType=Array;Ni.prototype.DefaultInterpolation=ws;Ni.prototype.InterpolantFactoryMethodLinear=void 0;Ni.prototype.InterpolantFactoryMethodSmooth=void 0;var _a=class extends Tn{};_a.prototype.ValueTypeName="color";var Ma=class extends Tn{};Ma.prototype.ValueTypeName="number";var Sa=class extends lr{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let s=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(n-t)/(r-t),c=e*a;for(let h=c+a;c!==h;c+=4)Dt.slerpFlat(s,0,o,c-a,o,c,l);return s}},Qs=class extends Tn{InterpolantFactoryMethodLinear(e){return new Sa(this.times,this.values,this.getValueSize(),e)}};Qs.prototype.ValueTypeName="quaternion";Qs.prototype.InterpolantFactoryMethodSmooth=void 0;var Ui=class extends Tn{constructor(e,t,n){super(e,t,n)}};Ui.prototype.ValueTypeName="string";Ui.prototype.ValueBufferType=Array;Ui.prototype.DefaultInterpolation=ws;Ui.prototype.InterpolantFactoryMethodLinear=void 0;Ui.prototype.InterpolantFactoryMethodSmooth=void 0;var Ea=class extends Tn{};Ea.prototype.ValueTypeName="vector";var wa=class{constructor(e,t,n){let r=this,s=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this.itemStart=function(h){a++,s===!1&&r.onStart!==void 0&&r.onStart(h,o,a),s=!0},this.itemEnd=function(h){o++,r.onProgress!==void 0&&r.onProgress(h,o,a),o===a&&(s=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(h){r.onError!==void 0&&r.onError(h)},this.resolveURL=function(h){return l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=c.length;u<d;u+=2){let f=c[u],m=c[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return m}return null}}},Dd=new wa,Ta=class{constructor(e){this.manager=e!==void 0?e:Dd,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let n=this;return new Promise(function(r,s){n.load(e,r,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}};Ta.DEFAULT_MATERIAL_NAME="__DEFAULT";var eo=class extends Nt{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Re(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}},to=class extends eo{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Nt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Re(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}},_c=new Ae,Uh=new P,Oh=new P,Ic=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new j(512,512),this.map=null,this.mapPass=null,this.matrix=new Ae,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Gr,this._frameExtents=new j(1,1),this._viewportCount=1,this._viewports=[new Mt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,n=this.matrix;Uh.setFromMatrixPosition(e.matrixWorld),t.position.copy(Uh),Oh.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Oh),t.updateMatrixWorld(),_c.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(_c),n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(_c)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var no=class extends Ns{constructor(e=-1,t=1,n=1,r=-1,s=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=s,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,s,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=s,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,s=n-e,o=n+e,a=r+t,l=r-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,o=s+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(s,o,a,l,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Pc=class extends Ic{constructor(){super(new no(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},io=class extends eo{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Nt.DEFAULT_UP),this.updateMatrix(),this.target=new Nt,this.shadow=new Pc}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var Aa=class extends $t{constructor(e=[]){super(),this.isArrayCamera=!0,this.cameras=e}};var jc="\\[\\]\\.:\\/",h0=new RegExp("["+jc+"]","g"),Qc="[^"+jc+"]",d0="[^"+jc.replace("\\.","")+"]",f0=/((?:WC+[\/:])*)/.source.replace("WC",Qc),p0=/(WCOD+)?/.source.replace("WCOD",d0),m0=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Qc),g0=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Qc),x0=new RegExp("^"+f0+p0+m0+g0+"$"),y0=["material","materials","bones","map"],kc=class{constructor(e,t,n){let r=n||xt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,s=n.length;r!==s;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},xt=class i{constructor(e,t,n){this.path=t,this.parsedPath=n||i.parseTrackName(t),this.node=i.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new i.Composite(e,t,n):new i(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(h0,"")}static parseTrackName(e){let t=x0.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(".");if(r!==void 0&&r!==-1){let s=n.nodeName.substring(r+1);y0.indexOf(s)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=s)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(s){for(let o=0;o<s.length;o++){let a=s[o];if(a.name===t||a.uuid===t)return a;let l=n(a.children);if(l)return l}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,s=n.length;r!==s;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,r=t.propertyName,s=t.propertyIndex;if(e||(e=i.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let o=e[r];if(o===void 0){let c=t.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+c+"."+r+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.needsUpdate!==void 0?a=this.Versioning.NeedsUpdate:e.matrixWorldNeedsUpdate!==void 0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(s!==void 0){if(r==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[s]!==void 0&&(s=e.morphTargetDictionary[s])}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=s}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=r;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};xt.Composite=kc;xt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};xt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};xt.prototype.GetterByBindingType=[xt.prototype._getValue_direct,xt.prototype._getValue_array,xt.prototype._getValue_arrayElement,xt.prototype._getValue_toArray];xt.prototype.SetterByBindingTypeAndVersioning=[[xt.prototype._setValue_direct,xt.prototype._setValue_direct_setNeedsUpdate,xt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[xt.prototype._setValue_array,xt.prototype._setValue_array_setNeedsUpdate,xt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[xt.prototype._setValue_arrayElement,xt.prototype._setValue_arrayElement_setNeedsUpdate,xt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[xt.prototype._setValue_fromArray,xt.prototype._setValue_fromArray_setNeedsUpdate,xt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Zb=new Float32Array(1);function eu(i,e,t,n){let r=b0(n);switch(t){case Hc:return i*e;case Vc:return i*e;case Wc:return i*e*2;case Ha:return i*e/r.components*r.byteLength;case Ga:return i*e/r.components*r.byteLength;case Xc:return i*e*2/r.components*r.byteLength;case Va:return i*e*2/r.components*r.byteLength;case Gc:return i*e*3/r.components*r.byteLength;case An:return i*e*4/r.components*r.byteLength;case Wa:return i*e*4/r.components*r.byteLength;case ao:case lo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case co:case uo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case qa:case Ka:return Math.max(i,16)*Math.max(e,8)/4;case Xa:case Ya:return Math.max(i,8)*Math.max(e,8)/2;case Za:case $a:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case Ja:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case ja:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Qa:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case el:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case tl:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case nl:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case il:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case rl:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case sl:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case ol:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case al:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case ll:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case cl:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case ul:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case hl:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case ho:case dl:case fl:return Math.ceil(i/4)*Math.ceil(e/4)*16;case qc:case pl:return Math.ceil(i/4)*Math.ceil(e/4)*8;case ml:case gl:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function b0(i){switch(i){case Kn:case Fc:return{byteLength:1,components:1};case Zr:case zc:case $r:return{byteLength:2,components:1};case za:case Ba:return{byteLength:2,components:4};case Fi:case Fa:case Fn:return{byteLength:4,components:1};case Bc:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"171"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="171");function sf(){let i=null,e=!1,t=null,n=null;function r(s,o){t(s,o),n=i.requestAnimationFrame(r)}return{start:function(){e!==!0&&t!==null&&(n=i.requestAnimationFrame(r),e=!0)},stop:function(){i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(s){t=s},setContext:function(s){i=s}}}function T0(i){let e=new WeakMap;function t(a,l){let c=a.array,h=a.usage,u=c.byteLength,d=i.createBuffer();i.bindBuffer(l,d),i.bufferData(l,c,h),a.onUploadCallback();let f;if(c instanceof Float32Array)f=i.FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?f=i.HALF_FLOAT:f=i.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=i.SHORT;else if(c instanceof Uint32Array)f=i.UNSIGNED_INT;else if(c instanceof Int32Array)f=i.INT;else if(c instanceof Int8Array)f=i.BYTE;else if(c instanceof Uint8Array)f=i.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:d,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:u}}function n(a,l,c){let h=l.array,u=l.updateRanges;if(i.bindBuffer(c,a),u.length===0)i.bufferSubData(c,0,h);else{u.sort((f,m)=>f.start-m.start);let d=0;for(let f=1;f<u.length;f++){let m=u[d],g=u[f];g.start<=m.start+m.count+1?m.count=Math.max(m.count,g.start+g.count-m.start):(++d,u[d]=g)}u.length=d+1;for(let f=0,m=u.length;f<m;f++){let g=u[f];i.bufferSubData(c,g.start*h.BYTES_PER_ELEMENT,h,g.start,g.count)}l.clearUpdateRanges()}l.onUploadCallback()}function r(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function s(a){a.isInterleavedBufferAttribute&&(a=a.data);let l=e.get(a);l&&(i.deleteBuffer(l.buffer),e.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let h=e.get(a);(!h||h.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let c=e.get(a);if(c===void 0)e.set(a,t(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,a,l),c.version=a.version}}return{get:r,remove:s,update:o}}var A0=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,R0=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,C0=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,I0=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,P0=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,k0=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,L0=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,D0=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,N0=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,U0=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,O0=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,F0=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,z0=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,B0=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,H0=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,G0=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,V0=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,W0=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,X0=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,q0=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Y0=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,K0=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Z0=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,$0=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,J0=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,j0=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,Q0=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,em=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,tm=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,nm=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,im="gl_FragColor = linearToOutputTexel( gl_FragColor );",rm=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,sm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,om=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,am=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,lm=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,cm=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,um=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,hm=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,dm=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fm=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,pm=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,mm=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,gm=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,xm=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,ym=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,bm=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,vm=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,_m=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Mm=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Sm=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Em=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,wm=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Tm=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Am=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Rm=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Cm=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Im=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Pm=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,km=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Lm=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Dm=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Nm=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Um=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Om=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Fm=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,zm=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Bm=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Hm=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Gm=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Vm=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Wm=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Xm=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,qm=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Ym=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Km=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,Zm=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,$m=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Jm=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,jm=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Qm=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,e1=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,t1=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,n1=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,i1=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,r1=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,s1=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,o1=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,a1=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,l1=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,c1=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,u1=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,h1=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,d1=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,f1=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,p1=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,m1=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,g1=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,x1=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,y1=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,b1=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,v1=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,_1=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
		
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
		
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		
		#else
		
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,M1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,S1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,E1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,w1=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,T1=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,A1=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,R1=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,C1=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,I1=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,P1=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,k1=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,L1=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,D1=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,N1=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,U1=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,O1=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,F1=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,z1=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,B1=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,H1=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,G1=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,V1=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,W1=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,X1=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,q1=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Y1=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,K1=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Z1=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,$1=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,J1=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,j1=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Q1=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,eg=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,tg=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,ng=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ig=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,rg=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sg=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Xe={alphahash_fragment:A0,alphahash_pars_fragment:R0,alphamap_fragment:C0,alphamap_pars_fragment:I0,alphatest_fragment:P0,alphatest_pars_fragment:k0,aomap_fragment:L0,aomap_pars_fragment:D0,batching_pars_vertex:N0,batching_vertex:U0,begin_vertex:O0,beginnormal_vertex:F0,bsdfs:z0,iridescence_fragment:B0,bumpmap_pars_fragment:H0,clipping_planes_fragment:G0,clipping_planes_pars_fragment:V0,clipping_planes_pars_vertex:W0,clipping_planes_vertex:X0,color_fragment:q0,color_pars_fragment:Y0,color_pars_vertex:K0,color_vertex:Z0,common:$0,cube_uv_reflection_fragment:J0,defaultnormal_vertex:j0,displacementmap_pars_vertex:Q0,displacementmap_vertex:em,emissivemap_fragment:tm,emissivemap_pars_fragment:nm,colorspace_fragment:im,colorspace_pars_fragment:rm,envmap_fragment:sm,envmap_common_pars_fragment:om,envmap_pars_fragment:am,envmap_pars_vertex:lm,envmap_physical_pars_fragment:bm,envmap_vertex:cm,fog_vertex:um,fog_pars_vertex:hm,fog_fragment:dm,fog_pars_fragment:fm,gradientmap_pars_fragment:pm,lightmap_pars_fragment:mm,lights_lambert_fragment:gm,lights_lambert_pars_fragment:xm,lights_pars_begin:ym,lights_toon_fragment:vm,lights_toon_pars_fragment:_m,lights_phong_fragment:Mm,lights_phong_pars_fragment:Sm,lights_physical_fragment:Em,lights_physical_pars_fragment:wm,lights_fragment_begin:Tm,lights_fragment_maps:Am,lights_fragment_end:Rm,logdepthbuf_fragment:Cm,logdepthbuf_pars_fragment:Im,logdepthbuf_pars_vertex:Pm,logdepthbuf_vertex:km,map_fragment:Lm,map_pars_fragment:Dm,map_particle_fragment:Nm,map_particle_pars_fragment:Um,metalnessmap_fragment:Om,metalnessmap_pars_fragment:Fm,morphinstance_vertex:zm,morphcolor_vertex:Bm,morphnormal_vertex:Hm,morphtarget_pars_vertex:Gm,morphtarget_vertex:Vm,normal_fragment_begin:Wm,normal_fragment_maps:Xm,normal_pars_fragment:qm,normal_pars_vertex:Ym,normal_vertex:Km,normalmap_pars_fragment:Zm,clearcoat_normal_fragment_begin:$m,clearcoat_normal_fragment_maps:Jm,clearcoat_pars_fragment:jm,iridescence_pars_fragment:Qm,opaque_fragment:e1,packing:t1,premultiplied_alpha_fragment:n1,project_vertex:i1,dithering_fragment:r1,dithering_pars_fragment:s1,roughnessmap_fragment:o1,roughnessmap_pars_fragment:a1,shadowmap_pars_fragment:l1,shadowmap_pars_vertex:c1,shadowmap_vertex:u1,shadowmask_pars_fragment:h1,skinbase_vertex:d1,skinning_pars_vertex:f1,skinning_vertex:p1,skinnormal_vertex:m1,specularmap_fragment:g1,specularmap_pars_fragment:x1,tonemapping_fragment:y1,tonemapping_pars_fragment:b1,transmission_fragment:v1,transmission_pars_fragment:_1,uv_pars_fragment:M1,uv_pars_vertex:S1,uv_vertex:E1,worldpos_vertex:w1,background_vert:T1,background_frag:A1,backgroundCube_vert:R1,backgroundCube_frag:C1,cube_vert:I1,cube_frag:P1,depth_vert:k1,depth_frag:L1,distanceRGBA_vert:D1,distanceRGBA_frag:N1,equirect_vert:U1,equirect_frag:O1,linedashed_vert:F1,linedashed_frag:z1,meshbasic_vert:B1,meshbasic_frag:H1,meshlambert_vert:G1,meshlambert_frag:V1,meshmatcap_vert:W1,meshmatcap_frag:X1,meshnormal_vert:q1,meshnormal_frag:Y1,meshphong_vert:K1,meshphong_frag:Z1,meshphysical_vert:$1,meshphysical_frag:J1,meshtoon_vert:j1,meshtoon_frag:Q1,points_vert:eg,points_frag:tg,shadow_vert:ng,shadow_frag:ig,sprite_vert:rg,sprite_frag:sg},le={common:{diffuse:{value:new Re(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ge},alphaMap:{value:null},alphaMapTransform:{value:new Ge},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ge}},envmap:{envMap:{value:null},envMapRotation:{value:new Ge},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ge}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ge}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ge},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ge},normalScale:{value:new j(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ge},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ge}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ge}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ge}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Re(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Re(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ge},alphaTest:{value:0},uvTransform:{value:new Ge}},sprite:{diffuse:{value:new Re(16777215)},opacity:{value:1},center:{value:new j(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ge},alphaMap:{value:null},alphaMapTransform:{value:new Ge},alphaTest:{value:0}}},Zn={basic:{uniforms:jt([le.common,le.specularmap,le.envmap,le.aomap,le.lightmap,le.fog]),vertexShader:Xe.meshbasic_vert,fragmentShader:Xe.meshbasic_frag},lambert:{uniforms:jt([le.common,le.specularmap,le.envmap,le.aomap,le.lightmap,le.emissivemap,le.bumpmap,le.normalmap,le.displacementmap,le.fog,le.lights,{emissive:{value:new Re(0)}}]),vertexShader:Xe.meshlambert_vert,fragmentShader:Xe.meshlambert_frag},phong:{uniforms:jt([le.common,le.specularmap,le.envmap,le.aomap,le.lightmap,le.emissivemap,le.bumpmap,le.normalmap,le.displacementmap,le.fog,le.lights,{emissive:{value:new Re(0)},specular:{value:new Re(1118481)},shininess:{value:30}}]),vertexShader:Xe.meshphong_vert,fragmentShader:Xe.meshphong_frag},standard:{uniforms:jt([le.common,le.envmap,le.aomap,le.lightmap,le.emissivemap,le.bumpmap,le.normalmap,le.displacementmap,le.roughnessmap,le.metalnessmap,le.fog,le.lights,{emissive:{value:new Re(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Xe.meshphysical_vert,fragmentShader:Xe.meshphysical_frag},toon:{uniforms:jt([le.common,le.aomap,le.lightmap,le.emissivemap,le.bumpmap,le.normalmap,le.displacementmap,le.gradientmap,le.fog,le.lights,{emissive:{value:new Re(0)}}]),vertexShader:Xe.meshtoon_vert,fragmentShader:Xe.meshtoon_frag},matcap:{uniforms:jt([le.common,le.bumpmap,le.normalmap,le.displacementmap,le.fog,{matcap:{value:null}}]),vertexShader:Xe.meshmatcap_vert,fragmentShader:Xe.meshmatcap_frag},points:{uniforms:jt([le.points,le.fog]),vertexShader:Xe.points_vert,fragmentShader:Xe.points_frag},dashed:{uniforms:jt([le.common,le.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Xe.linedashed_vert,fragmentShader:Xe.linedashed_frag},depth:{uniforms:jt([le.common,le.displacementmap]),vertexShader:Xe.depth_vert,fragmentShader:Xe.depth_frag},normal:{uniforms:jt([le.common,le.bumpmap,le.normalmap,le.displacementmap,{opacity:{value:1}}]),vertexShader:Xe.meshnormal_vert,fragmentShader:Xe.meshnormal_frag},sprite:{uniforms:jt([le.sprite,le.fog]),vertexShader:Xe.sprite_vert,fragmentShader:Xe.sprite_frag},background:{uniforms:{uvTransform:{value:new Ge},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Xe.background_vert,fragmentShader:Xe.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ge}},vertexShader:Xe.backgroundCube_vert,fragmentShader:Xe.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Xe.cube_vert,fragmentShader:Xe.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Xe.equirect_vert,fragmentShader:Xe.equirect_frag},distanceRGBA:{uniforms:jt([le.common,le.displacementmap,{referencePosition:{value:new P},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Xe.distanceRGBA_vert,fragmentShader:Xe.distanceRGBA_frag},shadow:{uniforms:jt([le.lights,le.fog,{color:{value:new Re(0)},opacity:{value:1}}]),vertexShader:Xe.shadow_vert,fragmentShader:Xe.shadow_frag}};Zn.physical={uniforms:jt([Zn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ge},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ge},clearcoatNormalScale:{value:new j(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ge},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ge},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ge},sheen:{value:0},sheenColor:{value:new Re(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ge},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ge},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ge},transmissionSamplerSize:{value:new j},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ge},attenuationDistance:{value:0},attenuationColor:{value:new Re(0)},specularColor:{value:new Re(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ge},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ge},anisotropyVector:{value:new j},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ge}}]),vertexShader:Xe.meshphysical_vert,fragmentShader:Xe.meshphysical_frag};var bl={r:0,b:0,g:0},pr=new Gt,og=new Ae;function ag(i,e,t,n,r,s,o){let a=new Re(0),l=s===!0?0:1,c,h,u=null,d=0,f=null;function m(v){let b=v.isScene===!0?v.background:null;return b&&b.isTexture&&(b=(v.backgroundBlurriness>0?t:e).get(b)),b}function g(v){let b=!1,A=m(v);A===null?p(a,l):A&&A.isColor&&(p(A,1),b=!0);let w=i.xr.getEnvironmentBlendMode();w==="additive"?n.buffers.color.setClear(0,0,0,1,o):w==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,o),(i.autoClear||b)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function x(v,b){let A=m(b);A&&(A.isCubeTexture||A.mapping===so)?(h===void 0&&(h=new Ze(new Pt(1,1,1),new Jt({name:"BackgroundCubeMaterial",uniforms:fr(Zn.backgroundCube.uniforms),vertexShader:Zn.backgroundCube.vertexShader,fragmentShader:Zn.backgroundCube.fragmentShader,side:qt,depthTest:!1,depthWrite:!1,fog:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(w,C,I){this.matrixWorld.copyPosition(I.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(h)),pr.copy(b.backgroundRotation),pr.x*=-1,pr.y*=-1,pr.z*=-1,A.isCubeTexture&&A.isRenderTargetTexture===!1&&(pr.y*=-1,pr.z*=-1),h.material.uniforms.envMap.value=A,h.material.uniforms.flipEnvMap.value=A.isCubeTexture&&A.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=b.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(og.makeRotationFromEuler(pr)),h.material.toneMapped=et.getTransfer(A.colorSpace)!==ht,(u!==A||d!==A.version||f!==i.toneMapping)&&(h.material.needsUpdate=!0,u=A,d=A.version,f=i.toneMapping),h.layers.enableAll(),v.unshift(h,h.geometry,h.material,0,0,null)):A&&A.isTexture&&(c===void 0&&(c=new Ze(new sn(2,2),new Jt({name:"BackgroundMaterial",uniforms:fr(Zn.background.uniforms),vertexShader:Zn.background.vertexShader,fragmentShader:Zn.background.fragmentShader,side:oi,depthTest:!1,depthWrite:!1,fog:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=A,c.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,c.material.toneMapped=et.getTransfer(A.colorSpace)!==ht,A.matrixAutoUpdate===!0&&A.updateMatrix(),c.material.uniforms.uvTransform.value.copy(A.matrix),(u!==A||d!==A.version||f!==i.toneMapping)&&(c.material.needsUpdate=!0,u=A,d=A.version,f=i.toneMapping),c.layers.enableAll(),v.unshift(c,c.geometry,c.material,0,0,null))}function p(v,b){v.getRGB(bl,$c(i)),n.buffers.color.setClear(bl.r,bl.g,bl.b,b,o)}function y(){h!==void 0&&(h.geometry.dispose(),h.material.dispose()),c!==void 0&&(c.geometry.dispose(),c.material.dispose())}return{getClearColor:function(){return a},setClearColor:function(v,b=1){a.set(v),l=b,p(a,l)},getClearAlpha:function(){return l},setClearAlpha:function(v){l=v,p(a,l)},render:g,addToRenderList:x,dispose:y}}function lg(i,e){let t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},r=d(null),s=r,o=!1;function a(M,k,B,O,H){let K=!1,G=u(O,B,k);s!==G&&(s=G,c(s.object)),K=f(M,O,B,H),K&&m(M,O,B,H),H!==null&&e.update(H,i.ELEMENT_ARRAY_BUFFER),(K||o)&&(o=!1,b(M,k,B,O),H!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(H).buffer))}function l(){return i.createVertexArray()}function c(M){return i.bindVertexArray(M)}function h(M){return i.deleteVertexArray(M)}function u(M,k,B){let O=B.wireframe===!0,H=n[M.id];H===void 0&&(H={},n[M.id]=H);let K=H[k.id];K===void 0&&(K={},H[k.id]=K);let G=K[O];return G===void 0&&(G=d(l()),K[O]=G),G}function d(M){let k=[],B=[],O=[];for(let H=0;H<t;H++)k[H]=0,B[H]=0,O[H]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:k,enabledAttributes:B,attributeDivisors:O,object:M,attributes:{},index:null}}function f(M,k,B,O){let H=s.attributes,K=k.attributes,G=0,ne=B.getAttributes();for(let V in ne)if(ne[V].location>=0){let me=H[V],_e=K[V];if(_e===void 0&&(V==="instanceMatrix"&&M.instanceMatrix&&(_e=M.instanceMatrix),V==="instanceColor"&&M.instanceColor&&(_e=M.instanceColor)),me===void 0||me.attribute!==_e||_e&&me.data!==_e.data)return!0;G++}return s.attributesNum!==G||s.index!==O}function m(M,k,B,O){let H={},K=k.attributes,G=0,ne=B.getAttributes();for(let V in ne)if(ne[V].location>=0){let me=K[V];me===void 0&&(V==="instanceMatrix"&&M.instanceMatrix&&(me=M.instanceMatrix),V==="instanceColor"&&M.instanceColor&&(me=M.instanceColor));let _e={};_e.attribute=me,me&&me.data&&(_e.data=me.data),H[V]=_e,G++}s.attributes=H,s.attributesNum=G,s.index=O}function g(){let M=s.newAttributes;for(let k=0,B=M.length;k<B;k++)M[k]=0}function x(M){p(M,0)}function p(M,k){let B=s.newAttributes,O=s.enabledAttributes,H=s.attributeDivisors;B[M]=1,O[M]===0&&(i.enableVertexAttribArray(M),O[M]=1),H[M]!==k&&(i.vertexAttribDivisor(M,k),H[M]=k)}function y(){let M=s.newAttributes,k=s.enabledAttributes;for(let B=0,O=k.length;B<O;B++)k[B]!==M[B]&&(i.disableVertexAttribArray(B),k[B]=0)}function v(M,k,B,O,H,K,G){G===!0?i.vertexAttribIPointer(M,k,B,H,K):i.vertexAttribPointer(M,k,B,O,H,K)}function b(M,k,B,O){g();let H=O.attributes,K=B.getAttributes(),G=k.defaultAttributeValues;for(let ne in K){let V=K[ne];if(V.location>=0){let ae=H[ne];if(ae===void 0&&(ne==="instanceMatrix"&&M.instanceMatrix&&(ae=M.instanceMatrix),ne==="instanceColor"&&M.instanceColor&&(ae=M.instanceColor)),ae!==void 0){let me=ae.normalized,_e=ae.itemSize,He=e.get(ae);if(He===void 0)continue;let st=He.buffer,Y=He.type,re=He.bytesPerElement,Ee=Y===i.INT||Y===i.UNSIGNED_INT||ae.gpuType===Fa;if(ae.isInterleavedBufferAttribute){let oe=ae.data,Ie=oe.stride,ze=ae.offset;if(oe.isInstancedInterleavedBuffer){for(let Ne=0;Ne<V.locationSize;Ne++)p(V.location+Ne,oe.meshPerAttribute);M.isInstancedMesh!==!0&&O._maxInstanceCount===void 0&&(O._maxInstanceCount=oe.meshPerAttribute*oe.count)}else for(let Ne=0;Ne<V.locationSize;Ne++)x(V.location+Ne);i.bindBuffer(i.ARRAY_BUFFER,st);for(let Ne=0;Ne<V.locationSize;Ne++)v(V.location+Ne,_e/V.locationSize,Y,me,Ie*re,(ze+_e/V.locationSize*Ne)*re,Ee)}else{if(ae.isInstancedBufferAttribute){for(let oe=0;oe<V.locationSize;oe++)p(V.location+oe,ae.meshPerAttribute);M.isInstancedMesh!==!0&&O._maxInstanceCount===void 0&&(O._maxInstanceCount=ae.meshPerAttribute*ae.count)}else for(let oe=0;oe<V.locationSize;oe++)x(V.location+oe);i.bindBuffer(i.ARRAY_BUFFER,st);for(let oe=0;oe<V.locationSize;oe++)v(V.location+oe,_e/V.locationSize,Y,me,_e*re,_e/V.locationSize*oe*re,Ee)}}else if(G!==void 0){let me=G[ne];if(me!==void 0)switch(me.length){case 2:i.vertexAttrib2fv(V.location,me);break;case 3:i.vertexAttrib3fv(V.location,me);break;case 4:i.vertexAttrib4fv(V.location,me);break;default:i.vertexAttrib1fv(V.location,me)}}}}y()}function A(){I();for(let M in n){let k=n[M];for(let B in k){let O=k[B];for(let H in O)h(O[H].object),delete O[H];delete k[B]}delete n[M]}}function w(M){if(n[M.id]===void 0)return;let k=n[M.id];for(let B in k){let O=k[B];for(let H in O)h(O[H].object),delete O[H];delete k[B]}delete n[M.id]}function C(M){for(let k in n){let B=n[k];if(B[M.id]===void 0)continue;let O=B[M.id];for(let H in O)h(O[H].object),delete O[H];delete B[M.id]}}function I(){E(),o=!0,s!==r&&(s=r,c(s.object))}function E(){r.geometry=null,r.program=null,r.wireframe=!1}return{setup:a,reset:I,resetDefaultState:E,dispose:A,releaseStatesOfGeometry:w,releaseStatesOfProgram:C,initAttributes:g,enableAttribute:x,disableUnusedAttributes:y}}function cg(i,e,t){let n;function r(c){n=c}function s(c,h){i.drawArrays(n,c,h),t.update(h,n,1)}function o(c,h,u){u!==0&&(i.drawArraysInstanced(n,c,h,u),t.update(h,n,u))}function a(c,h,u){if(u===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,c,0,h,0,u);let f=0;for(let m=0;m<u;m++)f+=h[m];t.update(f,n,1)}function l(c,h,u,d){if(u===0)return;let f=e.get("WEBGL_multi_draw");if(f===null)for(let m=0;m<c.length;m++)o(c[m],h[m],d[m]);else{f.multiDrawArraysInstancedWEBGL(n,c,0,h,0,d,0,u);let m=0;for(let g=0;g<u;g++)m+=h[g]*d[g];t.update(m,n,1)}}this.setMode=r,this.render=s,this.renderInstances=o,this.renderMultiDraw=a,this.renderMultiDrawInstances=l}function ug(i,e,t,n){let r;function s(){if(r!==void 0)return r;if(e.has("EXT_texture_filter_anisotropic")===!0){let C=e.get("EXT_texture_filter_anisotropic");r=i.getParameter(C.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else r=0;return r}function o(C){return!(C!==An&&n.convert(C)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(C){let I=C===$r&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(C!==Kn&&n.convert(C)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE)&&C!==Fn&&!I)}function l(C){if(C==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";C="mediump"}return C==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(console.warn("THREE.WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=t.logarithmicDepthBuffer===!0,d=t.reverseDepthBuffer===!0&&e.has("EXT_clip_control"),f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),m=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),g=i.getParameter(i.MAX_TEXTURE_SIZE),x=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),p=i.getParameter(i.MAX_VERTEX_ATTRIBS),y=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),v=i.getParameter(i.MAX_VARYING_VECTORS),b=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),A=m>0,w=i.getParameter(i.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:s,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:u,reverseDepthBuffer:d,maxTextures:f,maxVertexTextures:m,maxTextureSize:g,maxCubemapSize:x,maxAttributes:p,maxVertexUniforms:y,maxVaryings:v,maxFragmentUniforms:b,vertexTextures:A,maxSamples:w}}function hg(i){let e=this,t=null,n=0,r=!1,s=!1,o=new Hn,a=new Ge,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||n!==0||r;return r=d,n=u.length,f},this.beginShadows=function(){s=!0,h(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(u,d){t=h(u,d,0)},this.setState=function(u,d,f){let m=u.clippingPlanes,g=u.clipIntersection,x=u.clipShadows,p=i.get(u);if(!r||m===null||m.length===0||s&&!x)s?h(null):c();else{let y=s?0:n,v=y*4,b=p.clippingState||null;l.value=b,b=h(m,d,v,f);for(let A=0;A!==v;++A)b[A]=t[A];p.clippingState=b,this.numIntersection=g?this.numPlanes:0,this.numPlanes+=y}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(u,d,f,m){let g=u!==null?u.length:0,x=null;if(g!==0){if(x=l.value,m!==!0||x===null){let p=f+g*4,y=d.matrixWorldInverse;a.getNormalMatrix(y),(x===null||x.length<p)&&(x=new Float32Array(p));for(let v=0,b=f;v!==g;++v,b+=4)o.copy(u[v]).applyMatrix4(y,a),o.normal.toArray(x,b),x[b+3]=o.constant}l.value=x,l.needsUpdate=!0}return e.numPlanes=g,e.numIntersection=0,x}}function dg(i){let e=new WeakMap;function t(o,a){return a===Kr?o.mapping=cr:a===Ua&&(o.mapping=ur),o}function n(o){if(o&&o.isTexture){let a=o.mapping;if(a===Kr||a===Ua)if(e.has(o)){let l=e.get(o).texture;return t(l,o.mapping)}else{let l=o.image;if(l&&l.height>0){let c=new ua(l.height);return c.fromEquirectangularTexture(i,o),e.set(o,c),o.addEventListener("dispose",r),t(c.texture,o.mapping)}else return null}}return o}function r(o){let a=o.target;a.removeEventListener("dispose",r);let l=e.get(a);l!==void 0&&(e.delete(a),l.dispose())}function s(){e=new WeakMap}return{get:n,dispose:s}}var Qr=4,Nd=[.125,.215,.35,.446,.526,.582],xr=20,tu=new no,Ud=new Re,nu=null,iu=0,ru=0,su=!1,gr=(1+Math.sqrt(5))/2,jr=1/gr,Od=[new P(-gr,jr,0),new P(gr,jr,0),new P(-jr,0,gr),new P(jr,0,gr),new P(0,gr,-jr),new P(0,gr,jr),new P(-1,1,-1),new P(1,1,-1),new P(-1,1,1),new P(1,1,1)],Ml=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,n=.1,r=100){nu=this._renderer.getRenderTarget(),iu=this._renderer.getActiveCubeFace(),ru=this._renderer.getActiveMipmapLevel(),su=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(256);let s=this._allocateTargets();return s.depthBuffer=!0,this._sceneToCubeUV(e,n,r,s),t>0&&this._blur(s,0,0,t),this._applyPMREM(s),this._cleanup(s),s}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Bd(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=zd(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(nu,iu,ru),this._renderer.xr.enabled=su,e.scissorTest=!1,vl(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===cr||e.mapping===ur?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),nu=this._renderer.getRenderTarget(),iu=this._renderer.getActiveCubeFace(),ru=this._renderer.getActiveMipmapLevel(),su=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:tn,minFilter:tn,generateMipmaps:!1,type:$r,format:An,colorSpace:ai,depthBuffer:!1},r=Fd(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Fd(e,t,n);let{_lodMax:s}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=fg(s)),this._blurMaterial=pg(s,e,t)}return r}_compileMaterial(e){let t=new Ze(this._lodPlanes[0],e);this._renderer.compile(t,tu)}_sceneToCubeUV(e,t,n,r){let a=new $t(90,1,t,n),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],h=this._renderer,u=h.autoClear,d=h.toneMapping;h.getClearColor(Ud),h.toneMapping=mi,h.autoClear=!1;let f=new rn({name:"PMREM.Background",side:qt,depthWrite:!1,depthTest:!1}),m=new Ze(new Pt,f),g=!1,x=e.background;x?x.isColor&&(f.color.copy(x),e.background=null,g=!0):(f.color.copy(Ud),g=!0);for(let p=0;p<6;p++){let y=p%3;y===0?(a.up.set(0,l[p],0),a.lookAt(c[p],0,0)):y===1?(a.up.set(0,0,l[p]),a.lookAt(0,c[p],0)):(a.up.set(0,l[p],0),a.lookAt(0,0,c[p]));let v=this._cubeSize;vl(r,y*v,p>2?v:0,v,v),h.setRenderTarget(r),g&&h.render(m,a),h.render(e,a)}m.geometry.dispose(),m.material.dispose(),h.toneMapping=d,h.autoClear=u,e.background=x}_textureToCubeUV(e,t){let n=this._renderer,r=e.mapping===cr||e.mapping===ur;r?(this._cubemapMaterial===null&&(this._cubemapMaterial=Bd()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=zd());let s=r?this._cubemapMaterial:this._equirectMaterial,o=new Ze(this._lodPlanes[0],s),a=s.uniforms;a.envMap.value=e;let l=this._cubeSize;vl(t,0,0,3*l,2*l),n.setRenderTarget(t),n.render(o,tu)}_applyPMREM(e){let t=this._renderer,n=t.autoClear;t.autoClear=!1;let r=this._lodPlanes.length;for(let s=1;s<r;s++){let o=Math.sqrt(this._sigmas[s]*this._sigmas[s]-this._sigmas[s-1]*this._sigmas[s-1]),a=Od[(r-s-1)%Od.length];this._blur(e,s-1,s,o,a)}t.autoClear=n}_blur(e,t,n,r,s){let o=this._pingPongRenderTarget;this._halfBlur(e,o,t,n,r,"latitudinal",s),this._halfBlur(o,e,n,n,r,"longitudinal",s)}_halfBlur(e,t,n,r,s,o,a){let l=this._renderer,c=this._blurMaterial;o!=="latitudinal"&&o!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=3,u=new Ze(this._lodPlanes[r],c),d=c.uniforms,f=this._sizeLods[n]-1,m=isFinite(s)?Math.PI/(2*f):2*Math.PI/(2*xr-1),g=s/m,x=isFinite(s)?1+Math.floor(h*g):xr;x>xr&&console.warn(`sigmaRadians, ${s}, is too large and will clip, as it requested ${x} samples when the maximum is set to ${xr}`);let p=[],y=0;for(let C=0;C<xr;++C){let I=C/g,E=Math.exp(-I*I/2);p.push(E),C===0?y+=E:C<x&&(y+=2*E)}for(let C=0;C<p.length;C++)p[C]=p[C]/y;d.envMap.value=e.texture,d.samples.value=x,d.weights.value=p,d.latitudinal.value=o==="latitudinal",a&&(d.poleAxis.value=a);let{_lodMax:v}=this;d.dTheta.value=m,d.mipInt.value=v-n;let b=this._sizeLods[r],A=3*b*(r>v-Qr?r-v+Qr:0),w=4*(this._cubeSize-b);vl(t,A,w,3*b,2*b),l.setRenderTarget(t),l.render(u,tu)}};function fg(i){let e=[],t=[],n=[],r=i,s=i-Qr+1+Nd.length;for(let o=0;o<s;o++){let a=Math.pow(2,r);t.push(a);let l=1/a;o>i-Qr?l=Nd[o-i+Qr-1]:o===0&&(l=0),n.push(l);let c=1/(a-2),h=-c,u=1+c,d=[h,h,u,h,u,u,h,h,u,u,h,u],f=6,m=6,g=3,x=2,p=1,y=new Float32Array(g*m*f),v=new Float32Array(x*m*f),b=new Float32Array(p*m*f);for(let w=0;w<f;w++){let C=w%3*2/3-1,I=w>2?0:-1,E=[C,I,0,C+2/3,I,0,C+2/3,I+1,0,C,I,0,C+2/3,I+1,0,C,I+1,0];y.set(E,g*m*w),v.set(d,x*m*w);let M=[w,w,w,w,w,w];b.set(M,p*m*w)}let A=new Rt;A.setAttribute("position",new pt(y,g)),A.setAttribute("uv",new pt(v,x)),A.setAttribute("faceIndex",new pt(b,p)),e.push(A),r>Qr&&r--}return{lodPlanes:e,sizeLods:t,sigmas:n}}function Fd(i,e,t){let n=new Vn(i,e,t);return n.texture.mapping=so,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function vl(i,e,t,n,r){i.viewport.set(e,t,n,r),i.scissor.set(e,t,n,r)}function pg(i,e,t){let n=new Float32Array(xr),r=new P(0,1,0);return new Jt({name:"SphericalGaussianBlur",defines:{n:xr,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:n},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:r}},vertexShader:mu(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:pi,depthTest:!1,depthWrite:!1})}function zd(){return new Jt({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:mu(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:pi,depthTest:!1,depthWrite:!1})}function Bd(){return new Jt({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:mu(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:pi,depthTest:!1,depthWrite:!1})}function mu(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function mg(i){let e=new WeakMap,t=null;function n(a){if(a&&a.isTexture){let l=a.mapping,c=l===Kr||l===Ua,h=l===cr||l===ur;if(c||h){let u=e.get(a),d=u!==void 0?u.texture.pmremVersion:0;if(a.isRenderTargetTexture&&a.pmremVersion!==d)return t===null&&(t=new Ml(i)),u=c?t.fromEquirectangular(a,u):t.fromCubemap(a,u),u.texture.pmremVersion=a.pmremVersion,e.set(a,u),u.texture;if(u!==void 0)return u.texture;{let f=a.image;return c&&f&&f.height>0||h&&f&&r(f)?(t===null&&(t=new Ml(i)),u=c?t.fromEquirectangular(a):t.fromCubemap(a),u.texture.pmremVersion=a.pmremVersion,e.set(a,u),a.addEventListener("dispose",s),u.texture):null}}}return a}function r(a){let l=0,c=6;for(let h=0;h<c;h++)a[h]!==void 0&&l++;return l===c}function s(a){let l=a.target;l.removeEventListener("dispose",s);let c=e.get(l);c!==void 0&&(e.delete(l),c.dispose())}function o(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:n,dispose:o}}function gg(i){let e={};function t(n){if(e[n]!==void 0)return e[n];let r;switch(n){case"WEBGL_depth_texture":r=i.getExtension("WEBGL_depth_texture")||i.getExtension("MOZ_WEBGL_depth_texture")||i.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":r=i.getExtension("EXT_texture_filter_anisotropic")||i.getExtension("MOZ_EXT_texture_filter_anisotropic")||i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":r=i.getExtension("WEBGL_compressed_texture_s3tc")||i.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":r=i.getExtension("WEBGL_compressed_texture_pvrtc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:r=i.getExtension(n)}return e[n]=r,r}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let r=t(n);return r===null&&dr("THREE.WebGLRenderer: "+n+" extension not supported."),r}}}function xg(i,e,t,n){let r={},s=new WeakMap;function o(u){let d=u.target;d.index!==null&&e.remove(d.index);for(let m in d.attributes)e.remove(d.attributes[m]);d.removeEventListener("dispose",o),delete r[d.id];let f=s.get(d);f&&(e.remove(f),s.delete(d)),n.releaseStatesOfGeometry(d),d.isInstancedBufferGeometry===!0&&delete d._maxInstanceCount,t.memory.geometries--}function a(u,d){return r[d.id]===!0||(d.addEventListener("dispose",o),r[d.id]=!0,t.memory.geometries++),d}function l(u){let d=u.attributes;for(let f in d)e.update(d[f],i.ARRAY_BUFFER)}function c(u){let d=[],f=u.index,m=u.attributes.position,g=0;if(f!==null){let y=f.array;g=f.version;for(let v=0,b=y.length;v<b;v+=3){let A=y[v+0],w=y[v+1],C=y[v+2];d.push(A,w,w,C,C,A)}}else if(m!==void 0){let y=m.array;g=m.version;for(let v=0,b=y.length/3-1;v<b;v+=3){let A=v+0,w=v+1,C=v+2;d.push(A,w,w,C,C,A)}}else return;let x=new(Zc(d)?Ds:Ls)(d,1);x.version=g;let p=s.get(u);p&&e.remove(p),s.set(u,x)}function h(u){let d=s.get(u);if(d){let f=u.index;f!==null&&d.version<f.version&&c(u)}else c(u);return s.get(u)}return{get:a,update:l,getWireframeAttribute:h}}function yg(i,e,t){let n;function r(d){n=d}let s,o;function a(d){s=d.type,o=d.bytesPerElement}function l(d,f){i.drawElements(n,f,s,d*o),t.update(f,n,1)}function c(d,f,m){m!==0&&(i.drawElementsInstanced(n,f,s,d*o,m),t.update(f,n,m))}function h(d,f,m){if(m===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,f,0,s,d,0,m);let x=0;for(let p=0;p<m;p++)x+=f[p];t.update(x,n,1)}function u(d,f,m,g){if(m===0)return;let x=e.get("WEBGL_multi_draw");if(x===null)for(let p=0;p<d.length;p++)c(d[p]/o,f[p],g[p]);else{x.multiDrawElementsInstancedWEBGL(n,f,0,s,d,0,g,0,m);let p=0;for(let y=0;y<m;y++)p+=f[y]*g[y];t.update(p,n,1)}}this.setMode=r,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h,this.renderMultiDrawInstances=u}function bg(i){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(s,o,a){switch(t.calls++,o){case i.TRIANGLES:t.triangles+=a*(s/3);break;case i.LINES:t.lines+=a*(s/2);break;case i.LINE_STRIP:t.lines+=a*(s-1);break;case i.LINE_LOOP:t.lines+=a*s;break;case i.POINTS:t.points+=a*s;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",o);break}}function r(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:r,update:n}}function vg(i,e,t){let n=new WeakMap,r=new Mt;function s(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0,d=n.get(a);if(d===void 0||d.count!==u){let E=function(){C.dispose(),n.delete(a),a.removeEventListener("dispose",E)};d!==void 0&&d.texture.dispose();let f=a.morphAttributes.position!==void 0,m=a.morphAttributes.normal!==void 0,g=a.morphAttributes.color!==void 0,x=a.morphAttributes.position||[],p=a.morphAttributes.normal||[],y=a.morphAttributes.color||[],v=0;f===!0&&(v=1),m===!0&&(v=2),g===!0&&(v=3);let b=a.attributes.position.count*v,A=1;b>e.maxTextureSize&&(A=Math.ceil(b/e.maxTextureSize),b=e.maxTextureSize);let w=new Float32Array(b*A*4*u),C=new Is(w,b,A,u);C.type=Fn,C.needsUpdate=!0;let I=v*4;for(let M=0;M<u;M++){let k=x[M],B=p[M],O=y[M],H=b*A*4*M;for(let K=0;K<k.count;K++){let G=K*I;f===!0&&(r.fromBufferAttribute(k,K),w[H+G+0]=r.x,w[H+G+1]=r.y,w[H+G+2]=r.z,w[H+G+3]=0),m===!0&&(r.fromBufferAttribute(B,K),w[H+G+4]=r.x,w[H+G+5]=r.y,w[H+G+6]=r.z,w[H+G+7]=0),g===!0&&(r.fromBufferAttribute(O,K),w[H+G+8]=r.x,w[H+G+9]=r.y,w[H+G+10]=r.z,w[H+G+11]=O.itemSize===4?r.w:1)}}d={count:u,texture:C,size:new j(b,A)},n.set(a,d),a.addEventListener("dispose",E)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",o.morphTexture,t);else{let f=0;for(let g=0;g<c.length;g++)f+=c[g];let m=a.morphTargetsRelative?1:1-f;l.getUniforms().setValue(i,"morphTargetBaseInfluence",m),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:s}}function _g(i,e,t,n){let r=new WeakMap;function s(l){let c=n.render.frame,h=l.geometry,u=e.get(l,h);if(r.get(u)!==c&&(e.update(u),r.set(u,c)),l.isInstancedMesh&&(l.hasEventListener("dispose",a)===!1&&l.addEventListener("dispose",a),r.get(l)!==c&&(t.update(l.instanceMatrix,i.ARRAY_BUFFER),l.instanceColor!==null&&t.update(l.instanceColor,i.ARRAY_BUFFER),r.set(l,c))),l.isSkinnedMesh){let d=l.skeleton;r.get(d)!==c&&(d.update(),r.set(d,c))}return u}function o(){r=new WeakMap}function a(l){let c=l.target;c.removeEventListener("dispose",a),t.remove(c.instanceMatrix),c.instanceColor!==null&&t.remove(c.instanceColor)}return{update:s,dispose:o}}var of=new nn,Hd=new zs(1,1),af=new Is,lf=new la,cf=new Us,Gd=[],Vd=[],Wd=new Float32Array(16),Xd=new Float32Array(9),qd=new Float32Array(4);function ts(i,e,t){let n=i[0];if(n<=0||n>0)return i;let r=e*t,s=Gd[r];if(s===void 0&&(s=new Float32Array(r),Gd[r]=s),e!==0){n.toArray(s,0);for(let o=1,a=0;o!==e;++o)a+=t,i[o].toArray(s,a)}return s}function Ot(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function Ft(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function El(i,e){let t=Vd[e];t===void 0&&(t=new Int32Array(e),Vd[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function Mg(i,e){let t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function Sg(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ot(t,e))return;i.uniform2fv(this.addr,e),Ft(t,e)}}function Eg(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Ot(t,e))return;i.uniform3fv(this.addr,e),Ft(t,e)}}function wg(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ot(t,e))return;i.uniform4fv(this.addr,e),Ft(t,e)}}function Tg(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ot(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),Ft(t,e)}else{if(Ot(t,n))return;qd.set(n),i.uniformMatrix2fv(this.addr,!1,qd),Ft(t,n)}}function Ag(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ot(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),Ft(t,e)}else{if(Ot(t,n))return;Xd.set(n),i.uniformMatrix3fv(this.addr,!1,Xd),Ft(t,n)}}function Rg(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ot(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),Ft(t,e)}else{if(Ot(t,n))return;Wd.set(n),i.uniformMatrix4fv(this.addr,!1,Wd),Ft(t,n)}}function Cg(i,e){let t=this.cache;t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function Ig(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ot(t,e))return;i.uniform2iv(this.addr,e),Ft(t,e)}}function Pg(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ot(t,e))return;i.uniform3iv(this.addr,e),Ft(t,e)}}function kg(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ot(t,e))return;i.uniform4iv(this.addr,e),Ft(t,e)}}function Lg(i,e){let t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function Dg(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ot(t,e))return;i.uniform2uiv(this.addr,e),Ft(t,e)}}function Ng(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ot(t,e))return;i.uniform3uiv(this.addr,e),Ft(t,e)}}function Ug(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ot(t,e))return;i.uniform4uiv(this.addr,e),Ft(t,e)}}function Og(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r);let s;this.type===i.SAMPLER_2D_SHADOW?(Hd.compareFunction=Yc,s=Hd):s=of,t.setTexture2D(e||s,r)}function Fg(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),t.setTexture3D(e||lf,r)}function zg(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),t.setTextureCube(e||cf,r)}function Bg(i,e,t){let n=this.cache,r=t.allocateTextureUnit();n[0]!==r&&(i.uniform1i(this.addr,r),n[0]=r),t.setTexture2DArray(e||af,r)}function Hg(i){switch(i){case 5126:return Mg;case 35664:return Sg;case 35665:return Eg;case 35666:return wg;case 35674:return Tg;case 35675:return Ag;case 35676:return Rg;case 5124:case 35670:return Cg;case 35667:case 35671:return Ig;case 35668:case 35672:return Pg;case 35669:case 35673:return kg;case 5125:return Lg;case 36294:return Dg;case 36295:return Ng;case 36296:return Ug;case 35678:case 36198:case 36298:case 36306:case 35682:return Og;case 35679:case 36299:case 36307:return Fg;case 35680:case 36300:case 36308:case 36293:return zg;case 36289:case 36303:case 36311:case 36292:return Bg}}function Gg(i,e){i.uniform1fv(this.addr,e)}function Vg(i,e){let t=ts(e,this.size,2);i.uniform2fv(this.addr,t)}function Wg(i,e){let t=ts(e,this.size,3);i.uniform3fv(this.addr,t)}function Xg(i,e){let t=ts(e,this.size,4);i.uniform4fv(this.addr,t)}function qg(i,e){let t=ts(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function Yg(i,e){let t=ts(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function Kg(i,e){let t=ts(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function Zg(i,e){i.uniform1iv(this.addr,e)}function $g(i,e){i.uniform2iv(this.addr,e)}function Jg(i,e){i.uniform3iv(this.addr,e)}function jg(i,e){i.uniform4iv(this.addr,e)}function Qg(i,e){i.uniform1uiv(this.addr,e)}function ex(i,e){i.uniform2uiv(this.addr,e)}function tx(i,e){i.uniform3uiv(this.addr,e)}function nx(i,e){i.uniform4uiv(this.addr,e)}function ix(i,e,t){let n=this.cache,r=e.length,s=El(t,r);Ot(n,s)||(i.uniform1iv(this.addr,s),Ft(n,s));for(let o=0;o!==r;++o)t.setTexture2D(e[o]||of,s[o])}function rx(i,e,t){let n=this.cache,r=e.length,s=El(t,r);Ot(n,s)||(i.uniform1iv(this.addr,s),Ft(n,s));for(let o=0;o!==r;++o)t.setTexture3D(e[o]||lf,s[o])}function sx(i,e,t){let n=this.cache,r=e.length,s=El(t,r);Ot(n,s)||(i.uniform1iv(this.addr,s),Ft(n,s));for(let o=0;o!==r;++o)t.setTextureCube(e[o]||cf,s[o])}function ox(i,e,t){let n=this.cache,r=e.length,s=El(t,r);Ot(n,s)||(i.uniform1iv(this.addr,s),Ft(n,s));for(let o=0;o!==r;++o)t.setTexture2DArray(e[o]||af,s[o])}function ax(i){switch(i){case 5126:return Gg;case 35664:return Vg;case 35665:return Wg;case 35666:return Xg;case 35674:return qg;case 35675:return Yg;case 35676:return Kg;case 5124:case 35670:return Zg;case 35667:case 35671:return $g;case 35668:case 35672:return Jg;case 35669:case 35673:return jg;case 5125:return Qg;case 36294:return ex;case 36295:return tx;case 36296:return nx;case 35678:case 36198:case 36298:case 36306:case 35682:return ix;case 35679:case 36299:case 36307:return rx;case 35680:case 36300:case 36308:case 36293:return sx;case 36289:case 36303:case 36311:case 36292:return ox}}var au=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Hg(t.type)}},lu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=ax(t.type)}},cu=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let s=0,o=r.length;s!==o;++s){let a=r[s];a.setValue(e,t[a.id],n)}}},ou=/(\w+)(\])?(\[|\.)?/g;function Yd(i,e){i.seq.push(e),i.map[e.id]=e}function lx(i,e,t){let n=i.name,r=n.length;for(ou.lastIndex=0;;){let s=ou.exec(n),o=ou.lastIndex,a=s[1],l=s[2]==="]",c=s[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===r){Yd(t,c===void 0?new au(a,i,e):new lu(a,i,e));break}else{let u=t.map[a];u===void 0&&(u=new cu(a),Yd(t,u)),t=u}}}var es=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let s=e.getActiveUniform(t,r),o=e.getUniformLocation(t,s.name);lx(s,o,this)}}setValue(e,t,n,r){let s=this.map[t];s!==void 0&&s.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let s=0,o=t.length;s!==o;++s){let a=t[s],l=n[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,s=e.length;r!==s;++r){let o=e[r];o.id in t&&n.push(o)}return n}};function Kd(i,e,t){let n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}var cx=37297,ux=0;function hx(i,e){let t=i.split(`
`),n=[],r=Math.max(e-6,0),s=Math.min(e+6,t.length);for(let o=r;o<s;o++){let a=o+1;n.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return n.join(`
`)}var Zd=new Ge;function dx(i){et._getMatrix(Zd,et.workingColorSpace,i);let e=`mat3( ${Zd.elements.map(t=>t.toFixed(4))} )`;switch(et.getTransfer(i)){case Ts:return[e,"LinearTransferOETF"];case ht:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",i),[e,"LinearTransferOETF"]}}function $d(i,e,t){let n=i.getShaderParameter(e,i.COMPILE_STATUS),r=i.getShaderInfoLog(e).trim();if(n&&r==="")return"";let s=/ERROR: 0:(\d+)/.exec(r);if(s){let o=parseInt(s[1]);return t.toUpperCase()+`

`+r+`

`+hx(i.getShaderSource(e),o)}else return r}function fx(i,e){let t=dx(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function px(i,e){let t;switch(e){case ad:t="Linear";break;case ld:t="Reinhard";break;case cd:t="Cineon";break;case ud:t="ACESFilmic";break;case dd:t="AgX";break;case fd:t="Neutral";break;case hd:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var _l=new P;function mx(){et.getLuminanceCoefficients(_l);let i=_l.x.toFixed(4),e=_l.y.toFixed(4),t=_l.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function gx(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(fo).join(`
`)}function xx(i){let e=[];for(let t in i){let n=i[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function yx(i,e){let t={},n=i.getProgramParameter(e,i.ACTIVE_ATTRIBUTES);for(let r=0;r<n;r++){let s=i.getActiveAttrib(e,r),o=s.name,a=1;s.type===i.FLOAT_MAT2&&(a=2),s.type===i.FLOAT_MAT3&&(a=3),s.type===i.FLOAT_MAT4&&(a=4),t[o]={type:s.type,location:i.getAttribLocation(e,o),locationSize:a}}return t}function fo(i){return i!==""}function Jd(i,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function jd(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var bx=/^[ \t]*#include +<([\w\d./]+)>/gm;function uu(i){return i.replace(bx,_x)}var vx=new Map;function _x(i,e){let t=Xe[e];if(t===void 0){let n=vx.get(e);if(n!==void 0)t=Xe[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,n);else throw new Error("Can not resolve #include <"+e+">")}return uu(t)}var Mx=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Qd(i){return i.replace(Mx,Sx)}function Sx(i,e,t,n){let r="";for(let s=parseInt(e);s<parseInt(t);s++)r+=n.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return r}function ef(i){let e=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?e+=`
#define HIGH_PRECISION`:i.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function Ex(i){let e="SHADOWMAP_TYPE_BASIC";return i.shadowMapType===Dc?e="SHADOWMAP_TYPE_PCF":i.shadowMapType===Bh?e="SHADOWMAP_TYPE_PCF_SOFT":i.shadowMapType===Yn&&(e="SHADOWMAP_TYPE_VSM"),e}function wx(i){let e="ENVMAP_TYPE_CUBE";if(i.envMap)switch(i.envMapMode){case cr:case ur:e="ENVMAP_TYPE_CUBE";break;case so:e="ENVMAP_TYPE_CUBE_UV";break}return e}function Tx(i){let e="ENVMAP_MODE_REFLECTION";if(i.envMap)switch(i.envMapMode){case ur:e="ENVMAP_MODE_REFRACTION";break}return e}function Ax(i){let e="ENVMAP_BLENDING_NONE";if(i.envMap)switch(i.combine){case Na:e="ENVMAP_BLENDING_MULTIPLY";break;case sd:e="ENVMAP_BLENDING_MIX";break;case od:e="ENVMAP_BLENDING_ADD";break}return e}function Rx(i){let e=i.envMapCubeUVHeight;if(e===null)return null;let t=Math.log2(e)-2,n=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:n,maxMip:t}}function Cx(i,e,t,n){let r=i.getContext(),s=t.defines,o=t.vertexShader,a=t.fragmentShader,l=Ex(t),c=wx(t),h=Tx(t),u=Ax(t),d=Rx(t),f=gx(t),m=xx(s),g=r.createProgram(),x,p,y=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(x=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(fo).join(`
`),x.length>0&&(x+=`
`),p=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(fo).join(`
`),p.length>0&&(p+=`
`)):(x=[ef(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(fo).join(`
`),p=[ef(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",d?"#define CUBEUV_TEXEL_WIDTH "+d.texelWidth:"",d?"#define CUBEUV_TEXEL_HEIGHT "+d.texelHeight:"",d?"#define CUBEUV_MAX_MIP "+d.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==mi?"#define TONE_MAPPING":"",t.toneMapping!==mi?Xe.tonemapping_pars_fragment:"",t.toneMapping!==mi?px("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Xe.colorspace_pars_fragment,fx("linearToOutputTexel",t.outputColorSpace),mx(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(fo).join(`
`)),o=uu(o),o=Jd(o,t),o=jd(o,t),a=uu(a),a=Jd(a,t),a=jd(a,t),o=Qd(o),a=Qd(a),t.isRawShaderMaterial!==!0&&(y=`#version 300 es
`,x=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,p=["#define varying in",t.glslVersion===Kc?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Kc?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let v=y+x+o,b=y+p+a,A=Kd(r,r.VERTEX_SHADER,v),w=Kd(r,r.FRAGMENT_SHADER,b);r.attachShader(g,A),r.attachShader(g,w),t.index0AttributeName!==void 0?r.bindAttribLocation(g,0,t.index0AttributeName):t.morphTargets===!0&&r.bindAttribLocation(g,0,"position"),r.linkProgram(g);function C(k){if(i.debug.checkShaderErrors){let B=r.getProgramInfoLog(g).trim(),O=r.getShaderInfoLog(A).trim(),H=r.getShaderInfoLog(w).trim(),K=!0,G=!0;if(r.getProgramParameter(g,r.LINK_STATUS)===!1)if(K=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(r,g,A,w);else{let ne=$d(r,A,"vertex"),V=$d(r,w,"fragment");console.error("THREE.WebGLProgram: Shader Error "+r.getError()+" - VALIDATE_STATUS "+r.getProgramParameter(g,r.VALIDATE_STATUS)+`

Material Name: `+k.name+`
Material Type: `+k.type+`

Program Info Log: `+B+`
`+ne+`
`+V)}else B!==""?console.warn("THREE.WebGLProgram: Program Info Log:",B):(O===""||H==="")&&(G=!1);G&&(k.diagnostics={runnable:K,programLog:B,vertexShader:{log:O,prefix:x},fragmentShader:{log:H,prefix:p}})}r.deleteShader(A),r.deleteShader(w),I=new es(r,g),E=yx(r,g)}let I;this.getUniforms=function(){return I===void 0&&C(this),I};let E;this.getAttributes=function(){return E===void 0&&C(this),E};let M=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return M===!1&&(M=r.getProgramParameter(g,cx)),M},this.destroy=function(){n.releaseStatesOfProgram(this),r.deleteProgram(g),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=ux++,this.cacheKey=e,this.usedTimes=1,this.program=g,this.vertexShader=A,this.fragmentShader=w,this}var Ix=0,hu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let t=e.vertexShader,n=e.fragmentShader,r=this._getShaderStage(t),s=this._getShaderStage(n),o=this._getShaderCacheForMaterial(e);return o.has(r)===!1&&(o.add(r),r.usedTimes++),o.has(s)===!1&&(o.add(s),s.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new du(e),t.set(e,n)),n}},du=class{constructor(e){this.id=Ix++,this.code=e,this.usedTimes=0}};function Px(i,e,t,n,r,s,o){let a=new ks,l=new hu,c=new Set,h=[],u=r.logarithmicDepthBuffer,d=r.vertexTextures,f=r.precision,m={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function g(E){return c.add(E),E===0?"uv":`uv${E}`}function x(E,M,k,B,O){let H=B.fog,K=O.geometry,G=E.isMeshStandardMaterial?B.environment:null,ne=(E.isMeshStandardMaterial?t:e).get(E.envMap||G),V=ne&&ne.mapping===so?ne.image.height:null,ae=m[E.type];E.precision!==null&&(f=r.getMaxPrecision(E.precision),f!==E.precision&&console.warn("THREE.WebGLProgram.getParameters:",E.precision,"not supported, using",f,"instead."));let me=K.morphAttributes.position||K.morphAttributes.normal||K.morphAttributes.color,_e=me!==void 0?me.length:0,He=0;K.morphAttributes.position!==void 0&&(He=1),K.morphAttributes.normal!==void 0&&(He=2),K.morphAttributes.color!==void 0&&(He=3);let st,Y,re,Ee;if(ae){let ut=Zn[ae];st=ut.vertexShader,Y=ut.fragmentShader}else st=E.vertexShader,Y=E.fragmentShader,l.update(E),re=l.getVertexShaderID(E),Ee=l.getFragmentShaderID(E);let oe=i.getRenderTarget(),Ie=i.state.buffers.depth.getReversed(),ze=O.isInstancedMesh===!0,Ne=O.isBatchedMesh===!0,je=!!E.map,$=!!E.matcap,ie=!!ne,R=!!E.aoMap,Te=!!E.lightMap,Q=!!E.bumpMap,xe=!!E.normalMap,se=!!E.displacementMap,De=!!E.emissiveMap,fe=!!E.metalnessMap,T=!!E.roughnessMap,_=E.anisotropy>0,U=E.clearcoat>0,X=E.dispersion>0,J=E.iridescence>0,q=E.sheen>0,we=E.transmission>0,ce=_&&!!E.anisotropyMap,ge=U&&!!E.clearcoatMap,Ke=U&&!!E.clearcoatNormalMap,te=U&&!!E.clearcoatRoughnessMap,be=J&&!!E.iridescenceMap,Le=J&&!!E.iridescenceThicknessMap,Oe=q&&!!E.sheenColorMap,ve=q&&!!E.sheenRoughnessMap,Je=!!E.specularMap,We=!!E.specularColorMap,gt=!!E.specularIntensityMap,L=we&&!!E.transmissionMap,ue=we&&!!E.thicknessMap,W=!!E.gradientMap,Z=!!E.alphaMap,pe=E.alphaTest>0,de=!!E.alphaHash,Ve=!!E.extensions,wt=mi;E.toneMapped&&(oe===null||oe.isXRRenderTarget===!0)&&(wt=i.toneMapping);let Yt={shaderID:ae,shaderType:E.type,shaderName:E.name,vertexShader:st,fragmentShader:Y,defines:E.defines,customVertexShaderID:re,customFragmentShaderID:Ee,isRawShaderMaterial:E.isRawShaderMaterial===!0,glslVersion:E.glslVersion,precision:f,batching:Ne,batchingColor:Ne&&O._colorsTexture!==null,instancing:ze,instancingColor:ze&&O.instanceColor!==null,instancingMorph:ze&&O.morphTexture!==null,supportsVertexTextures:d,outputColorSpace:oe===null?i.outputColorSpace:oe.isXRRenderTarget===!0?oe.texture.colorSpace:ai,alphaToCoverage:!!E.alphaToCoverage,map:je,matcap:$,envMap:ie,envMapMode:ie&&ne.mapping,envMapCubeUVHeight:V,aoMap:R,lightMap:Te,bumpMap:Q,normalMap:xe,displacementMap:d&&se,emissiveMap:De,normalMapObjectSpace:xe&&E.normalMapType===xd,normalMapTangentSpace:xe&&E.normalMapType===xl,metalnessMap:fe,roughnessMap:T,anisotropy:_,anisotropyMap:ce,clearcoat:U,clearcoatMap:ge,clearcoatNormalMap:Ke,clearcoatRoughnessMap:te,dispersion:X,iridescence:J,iridescenceMap:be,iridescenceThicknessMap:Le,sheen:q,sheenColorMap:Oe,sheenRoughnessMap:ve,specularMap:Je,specularColorMap:We,specularIntensityMap:gt,transmission:we,transmissionMap:L,thicknessMap:ue,gradientMap:W,opaque:E.transparent===!1&&E.blending===ir&&E.alphaToCoverage===!1,alphaMap:Z,alphaTest:pe,alphaHash:de,combine:E.combine,mapUv:je&&g(E.map.channel),aoMapUv:R&&g(E.aoMap.channel),lightMapUv:Te&&g(E.lightMap.channel),bumpMapUv:Q&&g(E.bumpMap.channel),normalMapUv:xe&&g(E.normalMap.channel),displacementMapUv:se&&g(E.displacementMap.channel),emissiveMapUv:De&&g(E.emissiveMap.channel),metalnessMapUv:fe&&g(E.metalnessMap.channel),roughnessMapUv:T&&g(E.roughnessMap.channel),anisotropyMapUv:ce&&g(E.anisotropyMap.channel),clearcoatMapUv:ge&&g(E.clearcoatMap.channel),clearcoatNormalMapUv:Ke&&g(E.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:te&&g(E.clearcoatRoughnessMap.channel),iridescenceMapUv:be&&g(E.iridescenceMap.channel),iridescenceThicknessMapUv:Le&&g(E.iridescenceThicknessMap.channel),sheenColorMapUv:Oe&&g(E.sheenColorMap.channel),sheenRoughnessMapUv:ve&&g(E.sheenRoughnessMap.channel),specularMapUv:Je&&g(E.specularMap.channel),specularColorMapUv:We&&g(E.specularColorMap.channel),specularIntensityMapUv:gt&&g(E.specularIntensityMap.channel),transmissionMapUv:L&&g(E.transmissionMap.channel),thicknessMapUv:ue&&g(E.thicknessMap.channel),alphaMapUv:Z&&g(E.alphaMap.channel),vertexTangents:!!K.attributes.tangent&&(xe||_),vertexColors:E.vertexColors,vertexAlphas:E.vertexColors===!0&&!!K.attributes.color&&K.attributes.color.itemSize===4,pointsUvs:O.isPoints===!0&&!!K.attributes.uv&&(je||Z),fog:!!H,useFog:E.fog===!0,fogExp2:!!H&&H.isFogExp2,flatShading:E.flatShading===!0,sizeAttenuation:E.sizeAttenuation===!0,logarithmicDepthBuffer:u,reverseDepthBuffer:Ie,skinning:O.isSkinnedMesh===!0,morphTargets:K.morphAttributes.position!==void 0,morphNormals:K.morphAttributes.normal!==void 0,morphColors:K.morphAttributes.color!==void 0,morphTargetsCount:_e,morphTextureStride:He,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbes:M.numLightProbes,numClippingPlanes:o.numPlanes,numClipIntersection:o.numIntersection,dithering:E.dithering,shadowMapEnabled:i.shadowMap.enabled&&k.length>0,shadowMapType:i.shadowMap.type,toneMapping:wt,decodeVideoTexture:je&&E.map.isVideoTexture===!0&&et.getTransfer(E.map.colorSpace)===ht,decodeVideoTextureEmissive:De&&E.emissiveMap.isVideoTexture===!0&&et.getTransfer(E.emissiveMap.colorSpace)===ht,premultipliedAlpha:E.premultipliedAlpha,doubleSided:E.side===Ut,flipSided:E.side===qt,useDepthPacking:E.depthPacking>=0,depthPacking:E.depthPacking||0,index0AttributeName:E.index0AttributeName,extensionClipCullDistance:Ve&&E.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ve&&E.extensions.multiDraw===!0||Ne)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:E.customProgramCacheKey()};return Yt.vertexUv1s=c.has(1),Yt.vertexUv2s=c.has(2),Yt.vertexUv3s=c.has(3),c.clear(),Yt}function p(E){let M=[];if(E.shaderID?M.push(E.shaderID):(M.push(E.customVertexShaderID),M.push(E.customFragmentShaderID)),E.defines!==void 0)for(let k in E.defines)M.push(k),M.push(E.defines[k]);return E.isRawShaderMaterial===!1&&(y(M,E),v(M,E),M.push(i.outputColorSpace)),M.push(E.customProgramCacheKey),M.join()}function y(E,M){E.push(M.precision),E.push(M.outputColorSpace),E.push(M.envMapMode),E.push(M.envMapCubeUVHeight),E.push(M.mapUv),E.push(M.alphaMapUv),E.push(M.lightMapUv),E.push(M.aoMapUv),E.push(M.bumpMapUv),E.push(M.normalMapUv),E.push(M.displacementMapUv),E.push(M.emissiveMapUv),E.push(M.metalnessMapUv),E.push(M.roughnessMapUv),E.push(M.anisotropyMapUv),E.push(M.clearcoatMapUv),E.push(M.clearcoatNormalMapUv),E.push(M.clearcoatRoughnessMapUv),E.push(M.iridescenceMapUv),E.push(M.iridescenceThicknessMapUv),E.push(M.sheenColorMapUv),E.push(M.sheenRoughnessMapUv),E.push(M.specularMapUv),E.push(M.specularColorMapUv),E.push(M.specularIntensityMapUv),E.push(M.transmissionMapUv),E.push(M.thicknessMapUv),E.push(M.combine),E.push(M.fogExp2),E.push(M.sizeAttenuation),E.push(M.morphTargetsCount),E.push(M.morphAttributeCount),E.push(M.numDirLights),E.push(M.numPointLights),E.push(M.numSpotLights),E.push(M.numSpotLightMaps),E.push(M.numHemiLights),E.push(M.numRectAreaLights),E.push(M.numDirLightShadows),E.push(M.numPointLightShadows),E.push(M.numSpotLightShadows),E.push(M.numSpotLightShadowsWithMaps),E.push(M.numLightProbes),E.push(M.shadowMapType),E.push(M.toneMapping),E.push(M.numClippingPlanes),E.push(M.numClipIntersection),E.push(M.depthPacking)}function v(E,M){a.disableAll(),M.supportsVertexTextures&&a.enable(0),M.instancing&&a.enable(1),M.instancingColor&&a.enable(2),M.instancingMorph&&a.enable(3),M.matcap&&a.enable(4),M.envMap&&a.enable(5),M.normalMapObjectSpace&&a.enable(6),M.normalMapTangentSpace&&a.enable(7),M.clearcoat&&a.enable(8),M.iridescence&&a.enable(9),M.alphaTest&&a.enable(10),M.vertexColors&&a.enable(11),M.vertexAlphas&&a.enable(12),M.vertexUv1s&&a.enable(13),M.vertexUv2s&&a.enable(14),M.vertexUv3s&&a.enable(15),M.vertexTangents&&a.enable(16),M.anisotropy&&a.enable(17),M.alphaHash&&a.enable(18),M.batching&&a.enable(19),M.dispersion&&a.enable(20),M.batchingColor&&a.enable(21),E.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reverseDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),E.push(a.mask)}function b(E){let M=m[E.type],k;if(M){let B=Zn[M];k=Id.clone(B.uniforms)}else k=E.uniforms;return k}function A(E,M){let k;for(let B=0,O=h.length;B<O;B++){let H=h[B];if(H.cacheKey===M){k=H,++k.usedTimes;break}}return k===void 0&&(k=new Cx(i,M,E,s),h.push(k)),k}function w(E){if(--E.usedTimes===0){let M=h.indexOf(E);h[M]=h[h.length-1],h.pop(),E.destroy()}}function C(E){l.remove(E)}function I(){l.dispose()}return{getParameters:x,getProgramCacheKey:p,getUniforms:b,acquireProgram:A,releaseProgram:w,releaseShaderCache:C,programs:h,dispose:I}}function kx(){let i=new WeakMap;function e(o){return i.has(o)}function t(o){let a=i.get(o);return a===void 0&&(a={},i.set(o,a)),a}function n(o){i.delete(o)}function r(o,a,l){i.get(o)[a]=l}function s(){i=new WeakMap}return{has:e,get:t,remove:n,update:r,dispose:s}}function Lx(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.z!==e.z?i.z-e.z:i.id-e.id}function tf(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function nf(){let i=[],e=0,t=[],n=[],r=[];function s(){e=0,t.length=0,n.length=0,r.length=0}function o(u,d,f,m,g,x){let p=i[e];return p===void 0?(p={id:u.id,object:u,geometry:d,material:f,groupOrder:m,renderOrder:u.renderOrder,z:g,group:x},i[e]=p):(p.id=u.id,p.object=u,p.geometry=d,p.material=f,p.groupOrder=m,p.renderOrder=u.renderOrder,p.z=g,p.group=x),e++,p}function a(u,d,f,m,g,x){let p=o(u,d,f,m,g,x);f.transmission>0?n.push(p):f.transparent===!0?r.push(p):t.push(p)}function l(u,d,f,m,g,x){let p=o(u,d,f,m,g,x);f.transmission>0?n.unshift(p):f.transparent===!0?r.unshift(p):t.unshift(p)}function c(u,d){t.length>1&&t.sort(u||Lx),n.length>1&&n.sort(d||tf),r.length>1&&r.sort(d||tf)}function h(){for(let u=e,d=i.length;u<d;u++){let f=i[u];if(f.id===null)break;f.id=null,f.object=null,f.geometry=null,f.material=null,f.group=null}}return{opaque:t,transmissive:n,transparent:r,init:s,push:a,unshift:l,finish:h,sort:c}}function Dx(){let i=new WeakMap;function e(n,r){let s=i.get(n),o;return s===void 0?(o=new nf,i.set(n,[o])):r>=s.length?(o=new nf,s.push(o)):o=s[r],o}function t(){i=new WeakMap}return{get:e,dispose:t}}function Nx(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new P,color:new Re};break;case"SpotLight":t={position:new P,direction:new P,color:new Re,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new P,color:new Re,distance:0,decay:0};break;case"HemisphereLight":t={direction:new P,skyColor:new Re,groundColor:new Re};break;case"RectAreaLight":t={color:new Re,position:new P,halfWidth:new P,halfHeight:new P};break}return i[e.id]=t,t}}}function Ux(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new j};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new j};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new j,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[e.id]=t,t}}}var Ox=0;function Fx(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function zx(i){let e=new Nx,t=Ux(),n={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new P);let r=new P,s=new Ae,o=new Ae;function a(c){let h=0,u=0,d=0;for(let E=0;E<9;E++)n.probe[E].set(0,0,0);let f=0,m=0,g=0,x=0,p=0,y=0,v=0,b=0,A=0,w=0,C=0;c.sort(Fx);for(let E=0,M=c.length;E<M;E++){let k=c[E],B=k.color,O=k.intensity,H=k.distance,K=k.shadow&&k.shadow.map?k.shadow.map.texture:null;if(k.isAmbientLight)h+=B.r*O,u+=B.g*O,d+=B.b*O;else if(k.isLightProbe){for(let G=0;G<9;G++)n.probe[G].addScaledVector(k.sh.coefficients[G],O);C++}else if(k.isDirectionalLight){let G=e.get(k);if(G.color.copy(k.color).multiplyScalar(k.intensity),k.castShadow){let ne=k.shadow,V=t.get(k);V.shadowIntensity=ne.intensity,V.shadowBias=ne.bias,V.shadowNormalBias=ne.normalBias,V.shadowRadius=ne.radius,V.shadowMapSize=ne.mapSize,n.directionalShadow[f]=V,n.directionalShadowMap[f]=K,n.directionalShadowMatrix[f]=k.shadow.matrix,y++}n.directional[f]=G,f++}else if(k.isSpotLight){let G=e.get(k);G.position.setFromMatrixPosition(k.matrixWorld),G.color.copy(B).multiplyScalar(O),G.distance=H,G.coneCos=Math.cos(k.angle),G.penumbraCos=Math.cos(k.angle*(1-k.penumbra)),G.decay=k.decay,n.spot[g]=G;let ne=k.shadow;if(k.map&&(n.spotLightMap[A]=k.map,A++,ne.updateMatrices(k),k.castShadow&&w++),n.spotLightMatrix[g]=ne.matrix,k.castShadow){let V=t.get(k);V.shadowIntensity=ne.intensity,V.shadowBias=ne.bias,V.shadowNormalBias=ne.normalBias,V.shadowRadius=ne.radius,V.shadowMapSize=ne.mapSize,n.spotShadow[g]=V,n.spotShadowMap[g]=K,b++}g++}else if(k.isRectAreaLight){let G=e.get(k);G.color.copy(B).multiplyScalar(O),G.halfWidth.set(k.width*.5,0,0),G.halfHeight.set(0,k.height*.5,0),n.rectArea[x]=G,x++}else if(k.isPointLight){let G=e.get(k);if(G.color.copy(k.color).multiplyScalar(k.intensity),G.distance=k.distance,G.decay=k.decay,k.castShadow){let ne=k.shadow,V=t.get(k);V.shadowIntensity=ne.intensity,V.shadowBias=ne.bias,V.shadowNormalBias=ne.normalBias,V.shadowRadius=ne.radius,V.shadowMapSize=ne.mapSize,V.shadowCameraNear=ne.camera.near,V.shadowCameraFar=ne.camera.far,n.pointShadow[m]=V,n.pointShadowMap[m]=K,n.pointShadowMatrix[m]=k.shadow.matrix,v++}n.point[m]=G,m++}else if(k.isHemisphereLight){let G=e.get(k);G.skyColor.copy(k.color).multiplyScalar(O),G.groundColor.copy(k.groundColor).multiplyScalar(O),n.hemi[p]=G,p++}}x>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=le.LTC_FLOAT_1,n.rectAreaLTC2=le.LTC_FLOAT_2):(n.rectAreaLTC1=le.LTC_HALF_1,n.rectAreaLTC2=le.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=d;let I=n.hash;(I.directionalLength!==f||I.pointLength!==m||I.spotLength!==g||I.rectAreaLength!==x||I.hemiLength!==p||I.numDirectionalShadows!==y||I.numPointShadows!==v||I.numSpotShadows!==b||I.numSpotMaps!==A||I.numLightProbes!==C)&&(n.directional.length=f,n.spot.length=g,n.rectArea.length=x,n.point.length=m,n.hemi.length=p,n.directionalShadow.length=y,n.directionalShadowMap.length=y,n.pointShadow.length=v,n.pointShadowMap.length=v,n.spotShadow.length=b,n.spotShadowMap.length=b,n.directionalShadowMatrix.length=y,n.pointShadowMatrix.length=v,n.spotLightMatrix.length=b+A-w,n.spotLightMap.length=A,n.numSpotLightShadowsWithMaps=w,n.numLightProbes=C,I.directionalLength=f,I.pointLength=m,I.spotLength=g,I.rectAreaLength=x,I.hemiLength=p,I.numDirectionalShadows=y,I.numPointShadows=v,I.numSpotShadows=b,I.numSpotMaps=A,I.numLightProbes=C,n.version=Ox++)}function l(c,h){let u=0,d=0,f=0,m=0,g=0,x=h.matrixWorldInverse;for(let p=0,y=c.length;p<y;p++){let v=c[p];if(v.isDirectionalLight){let b=n.directional[u];b.direction.setFromMatrixPosition(v.matrixWorld),r.setFromMatrixPosition(v.target.matrixWorld),b.direction.sub(r),b.direction.transformDirection(x),u++}else if(v.isSpotLight){let b=n.spot[f];b.position.setFromMatrixPosition(v.matrixWorld),b.position.applyMatrix4(x),b.direction.setFromMatrixPosition(v.matrixWorld),r.setFromMatrixPosition(v.target.matrixWorld),b.direction.sub(r),b.direction.transformDirection(x),f++}else if(v.isRectAreaLight){let b=n.rectArea[m];b.position.setFromMatrixPosition(v.matrixWorld),b.position.applyMatrix4(x),o.identity(),s.copy(v.matrixWorld),s.premultiply(x),o.extractRotation(s),b.halfWidth.set(v.width*.5,0,0),b.halfHeight.set(0,v.height*.5,0),b.halfWidth.applyMatrix4(o),b.halfHeight.applyMatrix4(o),m++}else if(v.isPointLight){let b=n.point[d];b.position.setFromMatrixPosition(v.matrixWorld),b.position.applyMatrix4(x),d++}else if(v.isHemisphereLight){let b=n.hemi[g];b.direction.setFromMatrixPosition(v.matrixWorld),b.direction.transformDirection(x),g++}}}return{setup:a,setupView:l,state:n}}function rf(i){let e=new zx(i),t=[],n=[];function r(h){c.camera=h,t.length=0,n.length=0}function s(h){t.push(h)}function o(h){n.push(h)}function a(){e.setup(t)}function l(h){e.setupView(t,h)}let c={lightsArray:t,shadowsArray:n,camera:null,lights:e,transmissionRenderTarget:{}};return{init:r,state:c,setupLights:a,setupLightsView:l,pushLight:s,pushShadow:o}}function Bx(i){let e=new WeakMap;function t(r,s=0){let o=e.get(r),a;return o===void 0?(a=new rf(i),e.set(r,[a])):s>=o.length?(a=new rf(i),o.push(a)):a=o[s],a}function n(){e=new WeakMap}return{get:t,dispose:n}}var Hx=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,Gx=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function Vx(i,e,t){let n=new Gr,r=new j,s=new j,o=new Mt,a=new ga({depthPacking:gd}),l=new xa,c={},h=t.maxTextureSize,u={[oi]:qt,[qt]:oi,[Ut]:Ut},d=new Jt({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new j},radius:{value:4}},vertexShader:Hx,fragmentShader:Gx}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let m=new Rt;m.setAttribute("position",new pt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let g=new Ze(m,d),x=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Dc;let p=this.type;this.render=function(w,C,I){if(x.enabled===!1||x.autoUpdate===!1&&x.needsUpdate===!1||w.length===0)return;let E=i.getRenderTarget(),M=i.getActiveCubeFace(),k=i.getActiveMipmapLevel(),B=i.state;B.setBlending(pi),B.buffers.color.setClear(1,1,1,1),B.buffers.depth.setTest(!0),B.setScissorTest(!1);let O=p!==Yn&&this.type===Yn,H=p===Yn&&this.type!==Yn;for(let K=0,G=w.length;K<G;K++){let ne=w[K],V=ne.shadow;if(V===void 0){console.warn("THREE.WebGLShadowMap:",ne,"has no shadow.");continue}if(V.autoUpdate===!1&&V.needsUpdate===!1)continue;r.copy(V.mapSize);let ae=V.getFrameExtents();if(r.multiply(ae),s.copy(V.mapSize),(r.x>h||r.y>h)&&(r.x>h&&(s.x=Math.floor(h/ae.x),r.x=s.x*ae.x,V.mapSize.x=s.x),r.y>h&&(s.y=Math.floor(h/ae.y),r.y=s.y*ae.y,V.mapSize.y=s.y)),V.map===null||O===!0||H===!0){let _e=this.type!==Yn?{minFilter:fn,magFilter:fn}:{};V.map!==null&&V.map.dispose(),V.map=new Vn(r.x,r.y,_e),V.map.texture.name=ne.name+".shadowMap",V.camera.updateProjectionMatrix()}i.setRenderTarget(V.map),i.clear();let me=V.getViewportCount();for(let _e=0;_e<me;_e++){let He=V.getViewport(_e);o.set(s.x*He.x,s.y*He.y,s.x*He.z,s.y*He.w),B.viewport(o),V.updateMatrices(ne,_e),n=V.getFrustum(),b(C,I,V.camera,ne,this.type)}V.isPointLightShadow!==!0&&this.type===Yn&&y(V,I),V.needsUpdate=!1}p=this.type,x.needsUpdate=!1,i.setRenderTarget(E,M,k)};function y(w,C){let I=e.update(g);d.defines.VSM_SAMPLES!==w.blurSamples&&(d.defines.VSM_SAMPLES=w.blurSamples,f.defines.VSM_SAMPLES=w.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),w.mapPass===null&&(w.mapPass=new Vn(r.x,r.y)),d.uniforms.shadow_pass.value=w.map.texture,d.uniforms.resolution.value=w.mapSize,d.uniforms.radius.value=w.radius,i.setRenderTarget(w.mapPass),i.clear(),i.renderBufferDirect(C,null,I,d,g,null),f.uniforms.shadow_pass.value=w.mapPass.texture,f.uniforms.resolution.value=w.mapSize,f.uniforms.radius.value=w.radius,i.setRenderTarget(w.map),i.clear(),i.renderBufferDirect(C,null,I,f,g,null)}function v(w,C,I,E){let M=null,k=I.isPointLight===!0?w.customDistanceMaterial:w.customDepthMaterial;if(k!==void 0)M=k;else if(M=I.isPointLight===!0?l:a,i.localClippingEnabled&&C.clipShadows===!0&&Array.isArray(C.clippingPlanes)&&C.clippingPlanes.length!==0||C.displacementMap&&C.displacementScale!==0||C.alphaMap&&C.alphaTest>0||C.map&&C.alphaTest>0){let B=M.uuid,O=C.uuid,H=c[B];H===void 0&&(H={},c[B]=H);let K=H[O];K===void 0&&(K=M.clone(),H[O]=K,C.addEventListener("dispose",A)),M=K}if(M.visible=C.visible,M.wireframe=C.wireframe,E===Yn?M.side=C.shadowSide!==null?C.shadowSide:C.side:M.side=C.shadowSide!==null?C.shadowSide:u[C.side],M.alphaMap=C.alphaMap,M.alphaTest=C.alphaTest,M.map=C.map,M.clipShadows=C.clipShadows,M.clippingPlanes=C.clippingPlanes,M.clipIntersection=C.clipIntersection,M.displacementMap=C.displacementMap,M.displacementScale=C.displacementScale,M.displacementBias=C.displacementBias,M.wireframeLinewidth=C.wireframeLinewidth,M.linewidth=C.linewidth,I.isPointLight===!0&&M.isMeshDistanceMaterial===!0){let B=i.properties.get(M);B.light=I}return M}function b(w,C,I,E,M){if(w.visible===!1)return;if(w.layers.test(C.layers)&&(w.isMesh||w.isLine||w.isPoints)&&(w.castShadow||w.receiveShadow&&M===Yn)&&(!w.frustumCulled||n.intersectsObject(w))){w.modelViewMatrix.multiplyMatrices(I.matrixWorldInverse,w.matrixWorld);let O=e.update(w),H=w.material;if(Array.isArray(H)){let K=O.groups;for(let G=0,ne=K.length;G<ne;G++){let V=K[G],ae=H[V.materialIndex];if(ae&&ae.visible){let me=v(w,ae,E,M);w.onBeforeShadow(i,w,C,I,O,me,V),i.renderBufferDirect(I,null,O,me,w,V),w.onAfterShadow(i,w,C,I,O,me,V)}}}else if(H.visible){let K=v(w,H,E,M);w.onBeforeShadow(i,w,C,I,O,K,null),i.renderBufferDirect(I,null,O,K,w,null),w.onAfterShadow(i,w,C,I,O,K,null)}}let B=w.children;for(let O=0,H=B.length;O<H;O++)b(B[O],C,I,E,M)}function A(w){w.target.removeEventListener("dispose",A);for(let I in c){let E=c[I],M=w.target.uuid;M in E&&(E[M].dispose(),delete E[M])}}}var Wx={[Ra]:Ca,[Ia]:La,[Pa]:Da,[rr]:ka,[Ca]:Ra,[La]:Ia,[Da]:Pa,[ka]:rr};function Xx(i,e){function t(){let L=!1,ue=new Mt,W=null,Z=new Mt(0,0,0,0);return{setMask:function(pe){W!==pe&&!L&&(i.colorMask(pe,pe,pe,pe),W=pe)},setLocked:function(pe){L=pe},setClear:function(pe,de,Ve,wt,Yt){Yt===!0&&(pe*=wt,de*=wt,Ve*=wt),ue.set(pe,de,Ve,wt),Z.equals(ue)===!1&&(i.clearColor(pe,de,Ve,wt),Z.copy(ue))},reset:function(){L=!1,W=null,Z.set(-1,0,0,0)}}}function n(){let L=!1,ue=!1,W=null,Z=null,pe=null;return{setReversed:function(de){if(ue!==de){let Ve=e.get("EXT_clip_control");ue?Ve.clipControlEXT(Ve.LOWER_LEFT_EXT,Ve.ZERO_TO_ONE_EXT):Ve.clipControlEXT(Ve.LOWER_LEFT_EXT,Ve.NEGATIVE_ONE_TO_ONE_EXT);let wt=pe;pe=null,this.setClear(wt)}ue=de},getReversed:function(){return ue},setTest:function(de){de?oe(i.DEPTH_TEST):Ie(i.DEPTH_TEST)},setMask:function(de){W!==de&&!L&&(i.depthMask(de),W=de)},setFunc:function(de){if(ue&&(de=Wx[de]),Z!==de){switch(de){case Ra:i.depthFunc(i.NEVER);break;case Ca:i.depthFunc(i.ALWAYS);break;case Ia:i.depthFunc(i.LESS);break;case rr:i.depthFunc(i.LEQUAL);break;case Pa:i.depthFunc(i.EQUAL);break;case ka:i.depthFunc(i.GEQUAL);break;case La:i.depthFunc(i.GREATER);break;case Da:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}Z=de}},setLocked:function(de){L=de},setClear:function(de){pe!==de&&(ue&&(de=1-de),i.clearDepth(de),pe=de)},reset:function(){L=!1,W=null,Z=null,pe=null,ue=!1}}}function r(){let L=!1,ue=null,W=null,Z=null,pe=null,de=null,Ve=null,wt=null,Yt=null;return{setTest:function(ut){L||(ut?oe(i.STENCIL_TEST):Ie(i.STENCIL_TEST))},setMask:function(ut){ue!==ut&&!L&&(i.stencilMask(ut),ue=ut)},setFunc:function(ut,kn,jn){(W!==ut||Z!==kn||pe!==jn)&&(i.stencilFunc(ut,kn,jn),W=ut,Z=kn,pe=jn)},setOp:function(ut,kn,jn){(de!==ut||Ve!==kn||wt!==jn)&&(i.stencilOp(ut,kn,jn),de=ut,Ve=kn,wt=jn)},setLocked:function(ut){L=ut},setClear:function(ut){Yt!==ut&&(i.clearStencil(ut),Yt=ut)},reset:function(){L=!1,ue=null,W=null,Z=null,pe=null,de=null,Ve=null,wt=null,Yt=null}}}let s=new t,o=new n,a=new r,l=new WeakMap,c=new WeakMap,h={},u={},d=new WeakMap,f=[],m=null,g=!1,x=null,p=null,y=null,v=null,b=null,A=null,w=null,C=new Re(0,0,0),I=0,E=!1,M=null,k=null,B=null,O=null,H=null,K=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),G=!1,ne=0,V=i.getParameter(i.VERSION);V.indexOf("WebGL")!==-1?(ne=parseFloat(/^WebGL (\d)/.exec(V)[1]),G=ne>=1):V.indexOf("OpenGL ES")!==-1&&(ne=parseFloat(/^OpenGL ES (\d)/.exec(V)[1]),G=ne>=2);let ae=null,me={},_e=i.getParameter(i.SCISSOR_BOX),He=i.getParameter(i.VIEWPORT),st=new Mt().fromArray(_e),Y=new Mt().fromArray(He);function re(L,ue,W,Z){let pe=new Uint8Array(4),de=i.createTexture();i.bindTexture(L,de),i.texParameteri(L,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(L,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Ve=0;Ve<W;Ve++)L===i.TEXTURE_3D||L===i.TEXTURE_2D_ARRAY?i.texImage3D(ue,0,i.RGBA,1,1,Z,0,i.RGBA,i.UNSIGNED_BYTE,pe):i.texImage2D(ue+Ve,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,pe);return de}let Ee={};Ee[i.TEXTURE_2D]=re(i.TEXTURE_2D,i.TEXTURE_2D,1),Ee[i.TEXTURE_CUBE_MAP]=re(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),Ee[i.TEXTURE_2D_ARRAY]=re(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),Ee[i.TEXTURE_3D]=re(i.TEXTURE_3D,i.TEXTURE_3D,1,1),s.setClear(0,0,0,1),o.setClear(1),a.setClear(0),oe(i.DEPTH_TEST),o.setFunc(rr),Q(!1),xe(Lc),oe(i.CULL_FACE),R(pi);function oe(L){h[L]!==!0&&(i.enable(L),h[L]=!0)}function Ie(L){h[L]!==!1&&(i.disable(L),h[L]=!1)}function ze(L,ue){return u[L]!==ue?(i.bindFramebuffer(L,ue),u[L]=ue,L===i.DRAW_FRAMEBUFFER&&(u[i.FRAMEBUFFER]=ue),L===i.FRAMEBUFFER&&(u[i.DRAW_FRAMEBUFFER]=ue),!0):!1}function Ne(L,ue){let W=f,Z=!1;if(L){W=d.get(ue),W===void 0&&(W=[],d.set(ue,W));let pe=L.textures;if(W.length!==pe.length||W[0]!==i.COLOR_ATTACHMENT0){for(let de=0,Ve=pe.length;de<Ve;de++)W[de]=i.COLOR_ATTACHMENT0+de;W.length=pe.length,Z=!0}}else W[0]!==i.BACK&&(W[0]=i.BACK,Z=!0);Z&&i.drawBuffers(W)}function je(L){return m!==L?(i.useProgram(L),m=L,!0):!1}let $={[Pi]:i.FUNC_ADD,[Gh]:i.FUNC_SUBTRACT,[Vh]:i.FUNC_REVERSE_SUBTRACT};$[Wh]=i.MIN,$[Xh]=i.MAX;let ie={[qh]:i.ZERO,[Yh]:i.ONE,[Kh]:i.SRC_COLOR,[ta]:i.SRC_ALPHA,[ed]:i.SRC_ALPHA_SATURATE,[jh]:i.DST_COLOR,[$h]:i.DST_ALPHA,[Zh]:i.ONE_MINUS_SRC_COLOR,[na]:i.ONE_MINUS_SRC_ALPHA,[Qh]:i.ONE_MINUS_DST_COLOR,[Jh]:i.ONE_MINUS_DST_ALPHA,[td]:i.CONSTANT_COLOR,[nd]:i.ONE_MINUS_CONSTANT_COLOR,[id]:i.CONSTANT_ALPHA,[rd]:i.ONE_MINUS_CONSTANT_ALPHA};function R(L,ue,W,Z,pe,de,Ve,wt,Yt,ut){if(L===pi){g===!0&&(Ie(i.BLEND),g=!1);return}if(g===!1&&(oe(i.BLEND),g=!0),L!==Hh){if(L!==x||ut!==E){if((p!==Pi||b!==Pi)&&(i.blendEquation(i.FUNC_ADD),p=Pi,b=Pi),ut)switch(L){case ir:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case ro:i.blendFunc(i.ONE,i.ONE);break;case Nc:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Uc:i.blendFuncSeparate(i.ZERO,i.SRC_COLOR,i.ZERO,i.SRC_ALPHA);break;default:console.error("THREE.WebGLState: Invalid blending: ",L);break}else switch(L){case ir:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case ro:i.blendFunc(i.SRC_ALPHA,i.ONE);break;case Nc:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Uc:i.blendFunc(i.ZERO,i.SRC_COLOR);break;default:console.error("THREE.WebGLState: Invalid blending: ",L);break}y=null,v=null,A=null,w=null,C.set(0,0,0),I=0,x=L,E=ut}return}pe=pe||ue,de=de||W,Ve=Ve||Z,(ue!==p||pe!==b)&&(i.blendEquationSeparate($[ue],$[pe]),p=ue,b=pe),(W!==y||Z!==v||de!==A||Ve!==w)&&(i.blendFuncSeparate(ie[W],ie[Z],ie[de],ie[Ve]),y=W,v=Z,A=de,w=Ve),(wt.equals(C)===!1||Yt!==I)&&(i.blendColor(wt.r,wt.g,wt.b,Yt),C.copy(wt),I=Yt),x=L,E=!1}function Te(L,ue){L.side===Ut?Ie(i.CULL_FACE):oe(i.CULL_FACE);let W=L.side===qt;ue&&(W=!W),Q(W),L.blending===ir&&L.transparent===!1?R(pi):R(L.blending,L.blendEquation,L.blendSrc,L.blendDst,L.blendEquationAlpha,L.blendSrcAlpha,L.blendDstAlpha,L.blendColor,L.blendAlpha,L.premultipliedAlpha),o.setFunc(L.depthFunc),o.setTest(L.depthTest),o.setMask(L.depthWrite),s.setMask(L.colorWrite);let Z=L.stencilWrite;a.setTest(Z),Z&&(a.setMask(L.stencilWriteMask),a.setFunc(L.stencilFunc,L.stencilRef,L.stencilFuncMask),a.setOp(L.stencilFail,L.stencilZFail,L.stencilZPass)),De(L.polygonOffset,L.polygonOffsetFactor,L.polygonOffsetUnits),L.alphaToCoverage===!0?oe(i.SAMPLE_ALPHA_TO_COVERAGE):Ie(i.SAMPLE_ALPHA_TO_COVERAGE)}function Q(L){M!==L&&(L?i.frontFace(i.CW):i.frontFace(i.CCW),M=L)}function xe(L){L!==Fh?(oe(i.CULL_FACE),L!==k&&(L===Lc?i.cullFace(i.BACK):L===zh?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Ie(i.CULL_FACE),k=L}function se(L){L!==B&&(G&&i.lineWidth(L),B=L)}function De(L,ue,W){L?(oe(i.POLYGON_OFFSET_FILL),(O!==ue||H!==W)&&(i.polygonOffset(ue,W),O=ue,H=W)):Ie(i.POLYGON_OFFSET_FILL)}function fe(L){L?oe(i.SCISSOR_TEST):Ie(i.SCISSOR_TEST)}function T(L){L===void 0&&(L=i.TEXTURE0+K-1),ae!==L&&(i.activeTexture(L),ae=L)}function _(L,ue,W){W===void 0&&(ae===null?W=i.TEXTURE0+K-1:W=ae);let Z=me[W];Z===void 0&&(Z={type:void 0,texture:void 0},me[W]=Z),(Z.type!==L||Z.texture!==ue)&&(ae!==W&&(i.activeTexture(W),ae=W),i.bindTexture(L,ue||Ee[L]),Z.type=L,Z.texture=ue)}function U(){let L=me[ae];L!==void 0&&L.type!==void 0&&(i.bindTexture(L.type,null),L.type=void 0,L.texture=void 0)}function X(){try{i.compressedTexImage2D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function J(){try{i.compressedTexImage3D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function q(){try{i.texSubImage2D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function we(){try{i.texSubImage3D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function ce(){try{i.compressedTexSubImage2D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function ge(){try{i.compressedTexSubImage3D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function Ke(){try{i.texStorage2D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function te(){try{i.texStorage3D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function be(){try{i.texImage2D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function Le(){try{i.texImage3D.apply(i,arguments)}catch(L){console.error("THREE.WebGLState:",L)}}function Oe(L){st.equals(L)===!1&&(i.scissor(L.x,L.y,L.z,L.w),st.copy(L))}function ve(L){Y.equals(L)===!1&&(i.viewport(L.x,L.y,L.z,L.w),Y.copy(L))}function Je(L,ue){let W=c.get(ue);W===void 0&&(W=new WeakMap,c.set(ue,W));let Z=W.get(L);Z===void 0&&(Z=i.getUniformBlockIndex(ue,L.name),W.set(L,Z))}function We(L,ue){let Z=c.get(ue).get(L);l.get(ue)!==Z&&(i.uniformBlockBinding(ue,Z,L.__bindingPointIndex),l.set(ue,Z))}function gt(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),o.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),h={},ae=null,me={},u={},d=new WeakMap,f=[],m=null,g=!1,x=null,p=null,y=null,v=null,b=null,A=null,w=null,C=new Re(0,0,0),I=0,E=!1,M=null,k=null,B=null,O=null,H=null,st.set(0,0,i.canvas.width,i.canvas.height),Y.set(0,0,i.canvas.width,i.canvas.height),s.reset(),o.reset(),a.reset()}return{buffers:{color:s,depth:o,stencil:a},enable:oe,disable:Ie,bindFramebuffer:ze,drawBuffers:Ne,useProgram:je,setBlending:R,setMaterial:Te,setFlipSided:Q,setCullFace:xe,setLineWidth:se,setPolygonOffset:De,setScissorTest:fe,activeTexture:T,bindTexture:_,unbindTexture:U,compressedTexImage2D:X,compressedTexImage3D:J,texImage2D:be,texImage3D:Le,updateUBOMapping:Je,uniformBlockBinding:We,texStorage2D:Ke,texStorage3D:te,texSubImage2D:q,texSubImage3D:we,compressedTexSubImage2D:ce,compressedTexSubImage3D:ge,scissor:Oe,viewport:ve,reset:gt}}function qx(i,e,t,n,r,s,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new j,h=new WeakMap,u,d=new WeakMap,f=!1;try{f=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function m(T,_){return f?new OffscreenCanvas(T,_):Rs("canvas")}function g(T,_,U){let X=1,J=fe(T);if((J.width>U||J.height>U)&&(X=U/Math.max(J.width,J.height)),X<1)if(typeof HTMLImageElement<"u"&&T instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&T instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&T instanceof ImageBitmap||typeof VideoFrame<"u"&&T instanceof VideoFrame){let q=Math.floor(X*J.width),we=Math.floor(X*J.height);u===void 0&&(u=m(q,we));let ce=_?m(q,we):u;return ce.width=q,ce.height=we,ce.getContext("2d").drawImage(T,0,0,q,we),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+J.width+"x"+J.height+") to ("+q+"x"+we+")."),ce}else return"data"in T&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+J.width+"x"+J.height+")."),T;return T}function x(T){return T.generateMipmaps}function p(T){i.generateMipmap(T)}function y(T){return T.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:T.isWebGL3DRenderTarget?i.TEXTURE_3D:T.isWebGLArrayRenderTarget||T.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function v(T,_,U,X,J=!1){if(T!==null){if(i[T]!==void 0)return i[T];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+T+"'")}let q=_;if(_===i.RED&&(U===i.FLOAT&&(q=i.R32F),U===i.HALF_FLOAT&&(q=i.R16F),U===i.UNSIGNED_BYTE&&(q=i.R8)),_===i.RED_INTEGER&&(U===i.UNSIGNED_BYTE&&(q=i.R8UI),U===i.UNSIGNED_SHORT&&(q=i.R16UI),U===i.UNSIGNED_INT&&(q=i.R32UI),U===i.BYTE&&(q=i.R8I),U===i.SHORT&&(q=i.R16I),U===i.INT&&(q=i.R32I)),_===i.RG&&(U===i.FLOAT&&(q=i.RG32F),U===i.HALF_FLOAT&&(q=i.RG16F),U===i.UNSIGNED_BYTE&&(q=i.RG8)),_===i.RG_INTEGER&&(U===i.UNSIGNED_BYTE&&(q=i.RG8UI),U===i.UNSIGNED_SHORT&&(q=i.RG16UI),U===i.UNSIGNED_INT&&(q=i.RG32UI),U===i.BYTE&&(q=i.RG8I),U===i.SHORT&&(q=i.RG16I),U===i.INT&&(q=i.RG32I)),_===i.RGB_INTEGER&&(U===i.UNSIGNED_BYTE&&(q=i.RGB8UI),U===i.UNSIGNED_SHORT&&(q=i.RGB16UI),U===i.UNSIGNED_INT&&(q=i.RGB32UI),U===i.BYTE&&(q=i.RGB8I),U===i.SHORT&&(q=i.RGB16I),U===i.INT&&(q=i.RGB32I)),_===i.RGBA_INTEGER&&(U===i.UNSIGNED_BYTE&&(q=i.RGBA8UI),U===i.UNSIGNED_SHORT&&(q=i.RGBA16UI),U===i.UNSIGNED_INT&&(q=i.RGBA32UI),U===i.BYTE&&(q=i.RGBA8I),U===i.SHORT&&(q=i.RGBA16I),U===i.INT&&(q=i.RGBA32I)),_===i.RGB&&U===i.UNSIGNED_INT_5_9_9_9_REV&&(q=i.RGB9_E5),_===i.RGBA){let we=J?Ts:et.getTransfer(X);U===i.FLOAT&&(q=i.RGBA32F),U===i.HALF_FLOAT&&(q=i.RGBA16F),U===i.UNSIGNED_BYTE&&(q=we===ht?i.SRGB8_ALPHA8:i.RGBA8),U===i.UNSIGNED_SHORT_4_4_4_4&&(q=i.RGBA4),U===i.UNSIGNED_SHORT_5_5_5_1&&(q=i.RGB5_A1)}return(q===i.R16F||q===i.R32F||q===i.RG16F||q===i.RG32F||q===i.RGBA16F||q===i.RGBA32F)&&e.get("EXT_color_buffer_float"),q}function b(T,_){let U;return T?_===null||_===Fi||_===hr?U=i.DEPTH24_STENCIL8:_===Fn?U=i.DEPTH32F_STENCIL8:_===Zr&&(U=i.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):_===null||_===Fi||_===hr?U=i.DEPTH_COMPONENT24:_===Fn?U=i.DEPTH_COMPONENT32F:_===Zr&&(U=i.DEPTH_COMPONENT16),U}function A(T,_){return x(T)===!0||T.isFramebufferTexture&&T.minFilter!==fn&&T.minFilter!==tn?Math.log2(Math.max(_.width,_.height))+1:T.mipmaps!==void 0&&T.mipmaps.length>0?T.mipmaps.length:T.isCompressedTexture&&Array.isArray(T.image)?_.mipmaps.length:1}function w(T){let _=T.target;_.removeEventListener("dispose",w),I(_),_.isVideoTexture&&h.delete(_)}function C(T){let _=T.target;_.removeEventListener("dispose",C),M(_)}function I(T){let _=n.get(T);if(_.__webglInit===void 0)return;let U=T.source,X=d.get(U);if(X){let J=X[_.__cacheKey];J.usedTimes--,J.usedTimes===0&&E(T),Object.keys(X).length===0&&d.delete(U)}n.remove(T)}function E(T){let _=n.get(T);i.deleteTexture(_.__webglTexture);let U=T.source,X=d.get(U);delete X[_.__cacheKey],o.memory.textures--}function M(T){let _=n.get(T);if(T.depthTexture&&(T.depthTexture.dispose(),n.remove(T.depthTexture)),T.isWebGLCubeRenderTarget)for(let X=0;X<6;X++){if(Array.isArray(_.__webglFramebuffer[X]))for(let J=0;J<_.__webglFramebuffer[X].length;J++)i.deleteFramebuffer(_.__webglFramebuffer[X][J]);else i.deleteFramebuffer(_.__webglFramebuffer[X]);_.__webglDepthbuffer&&i.deleteRenderbuffer(_.__webglDepthbuffer[X])}else{if(Array.isArray(_.__webglFramebuffer))for(let X=0;X<_.__webglFramebuffer.length;X++)i.deleteFramebuffer(_.__webglFramebuffer[X]);else i.deleteFramebuffer(_.__webglFramebuffer);if(_.__webglDepthbuffer&&i.deleteRenderbuffer(_.__webglDepthbuffer),_.__webglMultisampledFramebuffer&&i.deleteFramebuffer(_.__webglMultisampledFramebuffer),_.__webglColorRenderbuffer)for(let X=0;X<_.__webglColorRenderbuffer.length;X++)_.__webglColorRenderbuffer[X]&&i.deleteRenderbuffer(_.__webglColorRenderbuffer[X]);_.__webglDepthRenderbuffer&&i.deleteRenderbuffer(_.__webglDepthRenderbuffer)}let U=T.textures;for(let X=0,J=U.length;X<J;X++){let q=n.get(U[X]);q.__webglTexture&&(i.deleteTexture(q.__webglTexture),o.memory.textures--),n.remove(U[X])}n.remove(T)}let k=0;function B(){k=0}function O(){let T=k;return T>=r.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+T+" texture units while this GPU supports only "+r.maxTextures),k+=1,T}function H(T){let _=[];return _.push(T.wrapS),_.push(T.wrapT),_.push(T.wrapR||0),_.push(T.magFilter),_.push(T.minFilter),_.push(T.anisotropy),_.push(T.internalFormat),_.push(T.format),_.push(T.type),_.push(T.generateMipmaps),_.push(T.premultiplyAlpha),_.push(T.flipY),_.push(T.unpackAlignment),_.push(T.colorSpace),_.join()}function K(T,_){let U=n.get(T);if(T.isVideoTexture&&se(T),T.isRenderTargetTexture===!1&&T.version>0&&U.__version!==T.version){let X=T.image;if(X===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(X.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{Y(U,T,_);return}}t.bindTexture(i.TEXTURE_2D,U.__webglTexture,i.TEXTURE0+_)}function G(T,_){let U=n.get(T);if(T.version>0&&U.__version!==T.version){Y(U,T,_);return}t.bindTexture(i.TEXTURE_2D_ARRAY,U.__webglTexture,i.TEXTURE0+_)}function ne(T,_){let U=n.get(T);if(T.version>0&&U.__version!==T.version){Y(U,T,_);return}t.bindTexture(i.TEXTURE_3D,U.__webglTexture,i.TEXTURE0+_)}function V(T,_){let U=n.get(T);if(T.version>0&&U.__version!==T.version){re(U,T,_);return}t.bindTexture(i.TEXTURE_CUBE_MAP,U.__webglTexture,i.TEXTURE0+_)}let ae={[ki]:i.REPEAT,[Ii]:i.CLAMP_TO_EDGE,[ia]:i.MIRRORED_REPEAT},me={[fn]:i.NEAREST,[pd]:i.NEAREST_MIPMAP_NEAREST,[oo]:i.NEAREST_MIPMAP_LINEAR,[tn]:i.LINEAR,[Oa]:i.LINEAR_MIPMAP_NEAREST,[Oi]:i.LINEAR_MIPMAP_LINEAR},_e={[yd]:i.NEVER,[Ed]:i.ALWAYS,[bd]:i.LESS,[Yc]:i.LEQUAL,[vd]:i.EQUAL,[Sd]:i.GEQUAL,[_d]:i.GREATER,[Md]:i.NOTEQUAL};function He(T,_){if(_.type===Fn&&e.has("OES_texture_float_linear")===!1&&(_.magFilter===tn||_.magFilter===Oa||_.magFilter===oo||_.magFilter===Oi||_.minFilter===tn||_.minFilter===Oa||_.minFilter===oo||_.minFilter===Oi)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(T,i.TEXTURE_WRAP_S,ae[_.wrapS]),i.texParameteri(T,i.TEXTURE_WRAP_T,ae[_.wrapT]),(T===i.TEXTURE_3D||T===i.TEXTURE_2D_ARRAY)&&i.texParameteri(T,i.TEXTURE_WRAP_R,ae[_.wrapR]),i.texParameteri(T,i.TEXTURE_MAG_FILTER,me[_.magFilter]),i.texParameteri(T,i.TEXTURE_MIN_FILTER,me[_.minFilter]),_.compareFunction&&(i.texParameteri(T,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(T,i.TEXTURE_COMPARE_FUNC,_e[_.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(_.magFilter===fn||_.minFilter!==oo&&_.minFilter!==Oi||_.type===Fn&&e.has("OES_texture_float_linear")===!1)return;if(_.anisotropy>1||n.get(_).__currentAnisotropy){let U=e.get("EXT_texture_filter_anisotropic");i.texParameterf(T,U.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(_.anisotropy,r.getMaxAnisotropy())),n.get(_).__currentAnisotropy=_.anisotropy}}}function st(T,_){let U=!1;T.__webglInit===void 0&&(T.__webglInit=!0,_.addEventListener("dispose",w));let X=_.source,J=d.get(X);J===void 0&&(J={},d.set(X,J));let q=H(_);if(q!==T.__cacheKey){J[q]===void 0&&(J[q]={texture:i.createTexture(),usedTimes:0},o.memory.textures++,U=!0),J[q].usedTimes++;let we=J[T.__cacheKey];we!==void 0&&(J[T.__cacheKey].usedTimes--,we.usedTimes===0&&E(_)),T.__cacheKey=q,T.__webglTexture=J[q].texture}return U}function Y(T,_,U){let X=i.TEXTURE_2D;(_.isDataArrayTexture||_.isCompressedArrayTexture)&&(X=i.TEXTURE_2D_ARRAY),_.isData3DTexture&&(X=i.TEXTURE_3D);let J=st(T,_),q=_.source;t.bindTexture(X,T.__webglTexture,i.TEXTURE0+U);let we=n.get(q);if(q.version!==we.__version||J===!0){t.activeTexture(i.TEXTURE0+U);let ce=et.getPrimaries(et.workingColorSpace),ge=_.colorSpace===gi?null:et.getPrimaries(_.colorSpace),Ke=_.colorSpace===gi||ce===ge?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,_.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,_.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ke);let te=g(_.image,!1,r.maxTextureSize);te=De(_,te);let be=s.convert(_.format,_.colorSpace),Le=s.convert(_.type),Oe=v(_.internalFormat,be,Le,_.colorSpace,_.isVideoTexture);He(X,_);let ve,Je=_.mipmaps,We=_.isVideoTexture!==!0,gt=we.__version===void 0||J===!0,L=q.dataReady,ue=A(_,te);if(_.isDepthTexture)Oe=b(_.format===sr,_.type),gt&&(We?t.texStorage2D(i.TEXTURE_2D,1,Oe,te.width,te.height):t.texImage2D(i.TEXTURE_2D,0,Oe,te.width,te.height,0,be,Le,null));else if(_.isDataTexture)if(Je.length>0){We&&gt&&t.texStorage2D(i.TEXTURE_2D,ue,Oe,Je[0].width,Je[0].height);for(let W=0,Z=Je.length;W<Z;W++)ve=Je[W],We?L&&t.texSubImage2D(i.TEXTURE_2D,W,0,0,ve.width,ve.height,be,Le,ve.data):t.texImage2D(i.TEXTURE_2D,W,Oe,ve.width,ve.height,0,be,Le,ve.data);_.generateMipmaps=!1}else We?(gt&&t.texStorage2D(i.TEXTURE_2D,ue,Oe,te.width,te.height),L&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,te.width,te.height,be,Le,te.data)):t.texImage2D(i.TEXTURE_2D,0,Oe,te.width,te.height,0,be,Le,te.data);else if(_.isCompressedTexture)if(_.isCompressedArrayTexture){We&&gt&&t.texStorage3D(i.TEXTURE_2D_ARRAY,ue,Oe,Je[0].width,Je[0].height,te.depth);for(let W=0,Z=Je.length;W<Z;W++)if(ve=Je[W],_.format!==An)if(be!==null)if(We){if(L)if(_.layerUpdates.size>0){let pe=eu(ve.width,ve.height,_.format,_.type);for(let de of _.layerUpdates){let Ve=ve.data.subarray(de*pe/ve.data.BYTES_PER_ELEMENT,(de+1)*pe/ve.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,W,0,0,de,ve.width,ve.height,1,be,Ve)}_.clearLayerUpdates()}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,W,0,0,0,ve.width,ve.height,te.depth,be,ve.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,W,Oe,ve.width,ve.height,te.depth,0,ve.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else We?L&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,W,0,0,0,ve.width,ve.height,te.depth,be,Le,ve.data):t.texImage3D(i.TEXTURE_2D_ARRAY,W,Oe,ve.width,ve.height,te.depth,0,be,Le,ve.data)}else{We&&gt&&t.texStorage2D(i.TEXTURE_2D,ue,Oe,Je[0].width,Je[0].height);for(let W=0,Z=Je.length;W<Z;W++)ve=Je[W],_.format!==An?be!==null?We?L&&t.compressedTexSubImage2D(i.TEXTURE_2D,W,0,0,ve.width,ve.height,be,ve.data):t.compressedTexImage2D(i.TEXTURE_2D,W,Oe,ve.width,ve.height,0,ve.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):We?L&&t.texSubImage2D(i.TEXTURE_2D,W,0,0,ve.width,ve.height,be,Le,ve.data):t.texImage2D(i.TEXTURE_2D,W,Oe,ve.width,ve.height,0,be,Le,ve.data)}else if(_.isDataArrayTexture)if(We){if(gt&&t.texStorage3D(i.TEXTURE_2D_ARRAY,ue,Oe,te.width,te.height,te.depth),L)if(_.layerUpdates.size>0){let W=eu(te.width,te.height,_.format,_.type);for(let Z of _.layerUpdates){let pe=te.data.subarray(Z*W/te.data.BYTES_PER_ELEMENT,(Z+1)*W/te.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,Z,te.width,te.height,1,be,Le,pe)}_.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,te.width,te.height,te.depth,be,Le,te.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,Oe,te.width,te.height,te.depth,0,be,Le,te.data);else if(_.isData3DTexture)We?(gt&&t.texStorage3D(i.TEXTURE_3D,ue,Oe,te.width,te.height,te.depth),L&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,te.width,te.height,te.depth,be,Le,te.data)):t.texImage3D(i.TEXTURE_3D,0,Oe,te.width,te.height,te.depth,0,be,Le,te.data);else if(_.isFramebufferTexture){if(gt)if(We)t.texStorage2D(i.TEXTURE_2D,ue,Oe,te.width,te.height);else{let W=te.width,Z=te.height;for(let pe=0;pe<ue;pe++)t.texImage2D(i.TEXTURE_2D,pe,Oe,W,Z,0,be,Le,null),W>>=1,Z>>=1}}else if(Je.length>0){if(We&&gt){let W=fe(Je[0]);t.texStorage2D(i.TEXTURE_2D,ue,Oe,W.width,W.height)}for(let W=0,Z=Je.length;W<Z;W++)ve=Je[W],We?L&&t.texSubImage2D(i.TEXTURE_2D,W,0,0,be,Le,ve):t.texImage2D(i.TEXTURE_2D,W,Oe,be,Le,ve);_.generateMipmaps=!1}else if(We){if(gt){let W=fe(te);t.texStorage2D(i.TEXTURE_2D,ue,Oe,W.width,W.height)}L&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,be,Le,te)}else t.texImage2D(i.TEXTURE_2D,0,Oe,be,Le,te);x(_)&&p(X),we.__version=q.version,_.onUpdate&&_.onUpdate(_)}T.__version=_.version}function re(T,_,U){if(_.image.length!==6)return;let X=st(T,_),J=_.source;t.bindTexture(i.TEXTURE_CUBE_MAP,T.__webglTexture,i.TEXTURE0+U);let q=n.get(J);if(J.version!==q.__version||X===!0){t.activeTexture(i.TEXTURE0+U);let we=et.getPrimaries(et.workingColorSpace),ce=_.colorSpace===gi?null:et.getPrimaries(_.colorSpace),ge=_.colorSpace===gi||we===ce?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,_.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,_.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,ge);let Ke=_.isCompressedTexture||_.image[0].isCompressedTexture,te=_.image[0]&&_.image[0].isDataTexture,be=[];for(let Z=0;Z<6;Z++)!Ke&&!te?be[Z]=g(_.image[Z],!0,r.maxCubemapSize):be[Z]=te?_.image[Z].image:_.image[Z],be[Z]=De(_,be[Z]);let Le=be[0],Oe=s.convert(_.format,_.colorSpace),ve=s.convert(_.type),Je=v(_.internalFormat,Oe,ve,_.colorSpace),We=_.isVideoTexture!==!0,gt=q.__version===void 0||X===!0,L=J.dataReady,ue=A(_,Le);He(i.TEXTURE_CUBE_MAP,_);let W;if(Ke){We&&gt&&t.texStorage2D(i.TEXTURE_CUBE_MAP,ue,Je,Le.width,Le.height);for(let Z=0;Z<6;Z++){W=be[Z].mipmaps;for(let pe=0;pe<W.length;pe++){let de=W[pe];_.format!==An?Oe!==null?We?L&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe,0,0,de.width,de.height,Oe,de.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe,Je,de.width,de.height,0,de.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):We?L&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe,0,0,de.width,de.height,Oe,ve,de.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe,Je,de.width,de.height,0,Oe,ve,de.data)}}}else{if(W=_.mipmaps,We&&gt){W.length>0&&ue++;let Z=fe(be[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,ue,Je,Z.width,Z.height)}for(let Z=0;Z<6;Z++)if(te){We?L&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,0,0,be[Z].width,be[Z].height,Oe,ve,be[Z].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,Je,be[Z].width,be[Z].height,0,Oe,ve,be[Z].data);for(let pe=0;pe<W.length;pe++){let Ve=W[pe].image[Z].image;We?L&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe+1,0,0,Ve.width,Ve.height,Oe,ve,Ve.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe+1,Je,Ve.width,Ve.height,0,Oe,ve,Ve.data)}}else{We?L&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,0,0,Oe,ve,be[Z]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,0,Je,Oe,ve,be[Z]);for(let pe=0;pe<W.length;pe++){let de=W[pe];We?L&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe+1,0,0,Oe,ve,de.image[Z]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Z,pe+1,Je,Oe,ve,de.image[Z])}}}x(_)&&p(i.TEXTURE_CUBE_MAP),q.__version=J.version,_.onUpdate&&_.onUpdate(_)}T.__version=_.version}function Ee(T,_,U,X,J,q){let we=s.convert(U.format,U.colorSpace),ce=s.convert(U.type),ge=v(U.internalFormat,we,ce,U.colorSpace),Ke=n.get(_),te=n.get(U);if(te.__renderTarget=_,!Ke.__hasExternalTextures){let be=Math.max(1,_.width>>q),Le=Math.max(1,_.height>>q);J===i.TEXTURE_3D||J===i.TEXTURE_2D_ARRAY?t.texImage3D(J,q,ge,be,Le,_.depth,0,we,ce,null):t.texImage2D(J,q,ge,be,Le,0,we,ce,null)}t.bindFramebuffer(i.FRAMEBUFFER,T),xe(_)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,X,J,te.__webglTexture,0,Q(_)):(J===i.TEXTURE_2D||J>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&J<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,X,J,te.__webglTexture,q),t.bindFramebuffer(i.FRAMEBUFFER,null)}function oe(T,_,U){if(i.bindRenderbuffer(i.RENDERBUFFER,T),_.depthBuffer){let X=_.depthTexture,J=X&&X.isDepthTexture?X.type:null,q=b(_.stencilBuffer,J),we=_.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ce=Q(_);xe(_)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,ce,q,_.width,_.height):U?i.renderbufferStorageMultisample(i.RENDERBUFFER,ce,q,_.width,_.height):i.renderbufferStorage(i.RENDERBUFFER,q,_.width,_.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,we,i.RENDERBUFFER,T)}else{let X=_.textures;for(let J=0;J<X.length;J++){let q=X[J],we=s.convert(q.format,q.colorSpace),ce=s.convert(q.type),ge=v(q.internalFormat,we,ce,q.colorSpace),Ke=Q(_);U&&xe(_)===!1?i.renderbufferStorageMultisample(i.RENDERBUFFER,Ke,ge,_.width,_.height):xe(_)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Ke,ge,_.width,_.height):i.renderbufferStorage(i.RENDERBUFFER,ge,_.width,_.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Ie(T,_){if(_&&_.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(i.FRAMEBUFFER,T),!(_.depthTexture&&_.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let X=n.get(_.depthTexture);X.__renderTarget=_,(!X.__webglTexture||_.depthTexture.image.width!==_.width||_.depthTexture.image.height!==_.height)&&(_.depthTexture.image.width=_.width,_.depthTexture.image.height=_.height,_.depthTexture.needsUpdate=!0),K(_.depthTexture,0);let J=X.__webglTexture,q=Q(_);if(_.depthTexture.format===nr)xe(_)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,J,0,q):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,J,0);else if(_.depthTexture.format===sr)xe(_)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,J,0,q):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,J,0);else throw new Error("Unknown depthTexture format")}function ze(T){let _=n.get(T),U=T.isWebGLCubeRenderTarget===!0;if(_.__boundDepthTexture!==T.depthTexture){let X=T.depthTexture;if(_.__depthDisposeCallback&&_.__depthDisposeCallback(),X){let J=()=>{delete _.__boundDepthTexture,delete _.__depthDisposeCallback,X.removeEventListener("dispose",J)};X.addEventListener("dispose",J),_.__depthDisposeCallback=J}_.__boundDepthTexture=X}if(T.depthTexture&&!_.__autoAllocateDepthBuffer){if(U)throw new Error("target.depthTexture not supported in Cube render targets");Ie(_.__webglFramebuffer,T)}else if(U){_.__webglDepthbuffer=[];for(let X=0;X<6;X++)if(t.bindFramebuffer(i.FRAMEBUFFER,_.__webglFramebuffer[X]),_.__webglDepthbuffer[X]===void 0)_.__webglDepthbuffer[X]=i.createRenderbuffer(),oe(_.__webglDepthbuffer[X],T,!1);else{let J=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,q=_.__webglDepthbuffer[X];i.bindRenderbuffer(i.RENDERBUFFER,q),i.framebufferRenderbuffer(i.FRAMEBUFFER,J,i.RENDERBUFFER,q)}}else if(t.bindFramebuffer(i.FRAMEBUFFER,_.__webglFramebuffer),_.__webglDepthbuffer===void 0)_.__webglDepthbuffer=i.createRenderbuffer(),oe(_.__webglDepthbuffer,T,!1);else{let X=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,J=_.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,J),i.framebufferRenderbuffer(i.FRAMEBUFFER,X,i.RENDERBUFFER,J)}t.bindFramebuffer(i.FRAMEBUFFER,null)}function Ne(T,_,U){let X=n.get(T);_!==void 0&&Ee(X.__webglFramebuffer,T,T.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),U!==void 0&&ze(T)}function je(T){let _=T.texture,U=n.get(T),X=n.get(_);T.addEventListener("dispose",C);let J=T.textures,q=T.isWebGLCubeRenderTarget===!0,we=J.length>1;if(we||(X.__webglTexture===void 0&&(X.__webglTexture=i.createTexture()),X.__version=_.version,o.memory.textures++),q){U.__webglFramebuffer=[];for(let ce=0;ce<6;ce++)if(_.mipmaps&&_.mipmaps.length>0){U.__webglFramebuffer[ce]=[];for(let ge=0;ge<_.mipmaps.length;ge++)U.__webglFramebuffer[ce][ge]=i.createFramebuffer()}else U.__webglFramebuffer[ce]=i.createFramebuffer()}else{if(_.mipmaps&&_.mipmaps.length>0){U.__webglFramebuffer=[];for(let ce=0;ce<_.mipmaps.length;ce++)U.__webglFramebuffer[ce]=i.createFramebuffer()}else U.__webglFramebuffer=i.createFramebuffer();if(we)for(let ce=0,ge=J.length;ce<ge;ce++){let Ke=n.get(J[ce]);Ke.__webglTexture===void 0&&(Ke.__webglTexture=i.createTexture(),o.memory.textures++)}if(T.samples>0&&xe(T)===!1){U.__webglMultisampledFramebuffer=i.createFramebuffer(),U.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,U.__webglMultisampledFramebuffer);for(let ce=0;ce<J.length;ce++){let ge=J[ce];U.__webglColorRenderbuffer[ce]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,U.__webglColorRenderbuffer[ce]);let Ke=s.convert(ge.format,ge.colorSpace),te=s.convert(ge.type),be=v(ge.internalFormat,Ke,te,ge.colorSpace,T.isXRRenderTarget===!0),Le=Q(T);i.renderbufferStorageMultisample(i.RENDERBUFFER,Le,be,T.width,T.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ce,i.RENDERBUFFER,U.__webglColorRenderbuffer[ce])}i.bindRenderbuffer(i.RENDERBUFFER,null),T.depthBuffer&&(U.__webglDepthRenderbuffer=i.createRenderbuffer(),oe(U.__webglDepthRenderbuffer,T,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(q){t.bindTexture(i.TEXTURE_CUBE_MAP,X.__webglTexture),He(i.TEXTURE_CUBE_MAP,_);for(let ce=0;ce<6;ce++)if(_.mipmaps&&_.mipmaps.length>0)for(let ge=0;ge<_.mipmaps.length;ge++)Ee(U.__webglFramebuffer[ce][ge],T,_,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+ce,ge);else Ee(U.__webglFramebuffer[ce],T,_,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+ce,0);x(_)&&p(i.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(we){for(let ce=0,ge=J.length;ce<ge;ce++){let Ke=J[ce],te=n.get(Ke);t.bindTexture(i.TEXTURE_2D,te.__webglTexture),He(i.TEXTURE_2D,Ke),Ee(U.__webglFramebuffer,T,Ke,i.COLOR_ATTACHMENT0+ce,i.TEXTURE_2D,0),x(Ke)&&p(i.TEXTURE_2D)}t.unbindTexture()}else{let ce=i.TEXTURE_2D;if((T.isWebGL3DRenderTarget||T.isWebGLArrayRenderTarget)&&(ce=T.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(ce,X.__webglTexture),He(ce,_),_.mipmaps&&_.mipmaps.length>0)for(let ge=0;ge<_.mipmaps.length;ge++)Ee(U.__webglFramebuffer[ge],T,_,i.COLOR_ATTACHMENT0,ce,ge);else Ee(U.__webglFramebuffer,T,_,i.COLOR_ATTACHMENT0,ce,0);x(_)&&p(ce),t.unbindTexture()}T.depthBuffer&&ze(T)}function $(T){let _=T.textures;for(let U=0,X=_.length;U<X;U++){let J=_[U];if(x(J)){let q=y(T),we=n.get(J).__webglTexture;t.bindTexture(q,we),p(q),t.unbindTexture()}}}let ie=[],R=[];function Te(T){if(T.samples>0){if(xe(T)===!1){let _=T.textures,U=T.width,X=T.height,J=i.COLOR_BUFFER_BIT,q=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,we=n.get(T),ce=_.length>1;if(ce)for(let ge=0;ge<_.length;ge++)t.bindFramebuffer(i.FRAMEBUFFER,we.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ge,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,we.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ge,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,we.__webglMultisampledFramebuffer),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,we.__webglFramebuffer);for(let ge=0;ge<_.length;ge++){if(T.resolveDepthBuffer&&(T.depthBuffer&&(J|=i.DEPTH_BUFFER_BIT),T.stencilBuffer&&T.resolveStencilBuffer&&(J|=i.STENCIL_BUFFER_BIT)),ce){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,we.__webglColorRenderbuffer[ge]);let Ke=n.get(_[ge]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,Ke,0)}i.blitFramebuffer(0,0,U,X,0,0,U,X,J,i.NEAREST),l===!0&&(ie.length=0,R.length=0,ie.push(i.COLOR_ATTACHMENT0+ge),T.depthBuffer&&T.resolveDepthBuffer===!1&&(ie.push(q),R.push(q),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,R)),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,ie))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),ce)for(let ge=0;ge<_.length;ge++){t.bindFramebuffer(i.FRAMEBUFFER,we.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ge,i.RENDERBUFFER,we.__webglColorRenderbuffer[ge]);let Ke=n.get(_[ge]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,we.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ge,i.TEXTURE_2D,Ke,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,we.__webglMultisampledFramebuffer)}else if(T.depthBuffer&&T.resolveDepthBuffer===!1&&l){let _=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[_])}}}function Q(T){return Math.min(r.maxSamples,T.samples)}function xe(T){let _=n.get(T);return T.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&_.__useRenderToTexture!==!1}function se(T){let _=o.render.frame;h.get(T)!==_&&(h.set(T,_),T.update())}function De(T,_){let U=T.colorSpace,X=T.format,J=T.type;return T.isCompressedTexture===!0||T.isVideoTexture===!0||U!==ai&&U!==gi&&(et.getTransfer(U)===ht?(X!==An||J!==Kn)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",U)),_}function fe(T){return typeof HTMLImageElement<"u"&&T instanceof HTMLImageElement?(c.width=T.naturalWidth||T.width,c.height=T.naturalHeight||T.height):typeof VideoFrame<"u"&&T instanceof VideoFrame?(c.width=T.displayWidth,c.height=T.displayHeight):(c.width=T.width,c.height=T.height),c}this.allocateTextureUnit=O,this.resetTextureUnits=B,this.setTexture2D=K,this.setTexture2DArray=G,this.setTexture3D=ne,this.setTextureCube=V,this.rebindTextures=Ne,this.setupRenderTarget=je,this.updateRenderTargetMipmap=$,this.updateMultisampleRenderTarget=Te,this.setupDepthRenderbuffer=ze,this.setupFrameBufferTexture=Ee,this.useMultisampledRTT=xe}function Yx(i,e){function t(n,r=gi){let s,o=et.getTransfer(r);if(n===Kn)return i.UNSIGNED_BYTE;if(n===za)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Ba)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Bc)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Fc)return i.BYTE;if(n===zc)return i.SHORT;if(n===Zr)return i.UNSIGNED_SHORT;if(n===Fa)return i.INT;if(n===Fi)return i.UNSIGNED_INT;if(n===Fn)return i.FLOAT;if(n===$r)return i.HALF_FLOAT;if(n===Hc)return i.ALPHA;if(n===Gc)return i.RGB;if(n===An)return i.RGBA;if(n===Vc)return i.LUMINANCE;if(n===Wc)return i.LUMINANCE_ALPHA;if(n===nr)return i.DEPTH_COMPONENT;if(n===sr)return i.DEPTH_STENCIL;if(n===Ha)return i.RED;if(n===Ga)return i.RED_INTEGER;if(n===Xc)return i.RG;if(n===Va)return i.RG_INTEGER;if(n===Wa)return i.RGBA_INTEGER;if(n===ao||n===lo||n===co||n===uo)if(o===ht)if(s=e.get("WEBGL_compressed_texture_s3tc_srgb"),s!==null){if(n===ao)return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===lo)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===co)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===uo)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(s=e.get("WEBGL_compressed_texture_s3tc"),s!==null){if(n===ao)return s.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===lo)return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===co)return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===uo)return s.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===Xa||n===qa||n===Ya||n===Ka)if(s=e.get("WEBGL_compressed_texture_pvrtc"),s!==null){if(n===Xa)return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===qa)return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Ya)return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Ka)return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Za||n===$a||n===Ja)if(s=e.get("WEBGL_compressed_texture_etc"),s!==null){if(n===Za||n===$a)return o===ht?s.COMPRESSED_SRGB8_ETC2:s.COMPRESSED_RGB8_ETC2;if(n===Ja)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:s.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(n===ja||n===Qa||n===el||n===tl||n===nl||n===il||n===rl||n===sl||n===ol||n===al||n===ll||n===cl||n===ul||n===hl)if(s=e.get("WEBGL_compressed_texture_astc"),s!==null){if(n===ja)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:s.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Qa)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:s.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===el)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:s.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===tl)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:s.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===nl)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:s.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===il)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:s.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===rl)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:s.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===sl)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:s.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===ol)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:s.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===al)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:s.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===ll)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:s.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===cl)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:s.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===ul)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:s.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===hl)return o===ht?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:s.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===ho||n===dl||n===fl)if(s=e.get("EXT_texture_compression_bptc"),s!==null){if(n===ho)return o===ht?s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:s.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===dl)return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===fl)return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===qc||n===pl||n===ml||n===gl)if(s=e.get("EXT_texture_compression_rgtc"),s!==null){if(n===ho)return s.COMPRESSED_RED_RGTC1_EXT;if(n===pl)return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===ml)return s.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===gl)return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===hr?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:t}}var Kx={type:"move"},po=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new mt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new mt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new P,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new P),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new mt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new P,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new P),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,s=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(let g of e.hand.values()){let x=t.getJointPose(g,n),p=this._getHandJoint(c,g);x!==null&&(p.matrix.fromArray(x.transform.matrix),p.matrix.decompose(p.position,p.rotation,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=x.radius),p.visible=x!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,m=.005;c.inputState.pinching&&d>f+m?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-m&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(s=t.getPose(e.gripSpace,n),s!==null&&(l.matrix.fromArray(s.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,s.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(s.linearVelocity)):l.hasLinearVelocity=!1,s.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(s.angularVelocity)):l.hasAngularVelocity=!1));a!==null&&(r=t.getPose(e.targetRaySpace,n),r===null&&s!==null&&(r=s),r!==null&&(a.matrix.fromArray(r.transform.matrix),a.matrix.decompose(a.position,a.rotation,a.scale),a.matrixWorldNeedsUpdate=!0,r.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(r.linearVelocity)):a.hasLinearVelocity=!1,r.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(r.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(Kx)))}return a!==null&&(a.visible=r!==null),l!==null&&(l.visible=s!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new mt;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},Zx=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,$x=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,fu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t,n){if(this.texture===null){let r=new nn,s=e.properties.get(r);s.__webglTexture=t.texture,(t.depthNear!=n.depthNear||t.depthFar!=n.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=r}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Jt({vertexShader:Zx,fragmentShader:$x,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Ze(new sn(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},pu=class extends li{constructor(e,t){super();let n=this,r=null,s=1,o=null,a="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,m=null,g=new fu,x=t.getContextAttributes(),p=null,y=null,v=[],b=[],A=new j,w=null,C=new $t;C.viewport=new Mt;let I=new $t;I.viewport=new Mt;let E=[C,I],M=new Aa,k=null,B=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(Y){let re=v[Y];return re===void 0&&(re=new po,v[Y]=re),re.getTargetRaySpace()},this.getControllerGrip=function(Y){let re=v[Y];return re===void 0&&(re=new po,v[Y]=re),re.getGripSpace()},this.getHand=function(Y){let re=v[Y];return re===void 0&&(re=new po,v[Y]=re),re.getHandSpace()};function O(Y){let re=b.indexOf(Y.inputSource);if(re===-1)return;let Ee=v[re];Ee!==void 0&&(Ee.update(Y.inputSource,Y.frame,c||o),Ee.dispatchEvent({type:Y.type,data:Y.inputSource}))}function H(){r.removeEventListener("select",O),r.removeEventListener("selectstart",O),r.removeEventListener("selectend",O),r.removeEventListener("squeeze",O),r.removeEventListener("squeezestart",O),r.removeEventListener("squeezeend",O),r.removeEventListener("end",H),r.removeEventListener("inputsourceschange",K);for(let Y=0;Y<v.length;Y++){let re=b[Y];re!==null&&(b[Y]=null,v[Y].disconnect(re))}k=null,B=null,g.reset(),e.setRenderTarget(p),f=null,d=null,u=null,r=null,y=null,st.stop(),n.isPresenting=!1,e.setPixelRatio(w),e.setSize(A.width,A.height,!1),n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(Y){s=Y,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(Y){a=Y,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(Y){c=Y},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u},this.getFrame=function(){return m},this.getSession=function(){return r},this.setSession=async function(Y){if(r=Y,r!==null){if(p=e.getRenderTarget(),r.addEventListener("select",O),r.addEventListener("selectstart",O),r.addEventListener("selectend",O),r.addEventListener("squeeze",O),r.addEventListener("squeezestart",O),r.addEventListener("squeezeend",O),r.addEventListener("end",H),r.addEventListener("inputsourceschange",K),x.xrCompatible!==!0&&await t.makeXRCompatible(),w=e.getPixelRatio(),e.getSize(A),r.renderState.layers===void 0){let re={antialias:x.antialias,alpha:!0,depth:x.depth,stencil:x.stencil,framebufferScaleFactor:s};f=new XRWebGLLayer(r,t,re),r.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new Vn(f.framebufferWidth,f.framebufferHeight,{format:An,type:Kn,colorSpace:e.outputColorSpace,stencilBuffer:x.stencil})}else{let re=null,Ee=null,oe=null;x.depth&&(oe=x.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,re=x.stencil?sr:nr,Ee=x.stencil?hr:Fi);let Ie={colorFormat:t.RGBA8,depthFormat:oe,scaleFactor:s};u=new XRWebGLBinding(r,t),d=u.createProjectionLayer(Ie),r.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),y=new Vn(d.textureWidth,d.textureHeight,{format:An,type:Kn,depthTexture:new zs(d.textureWidth,d.textureHeight,Ee,void 0,void 0,void 0,void 0,void 0,void 0,re),stencilBuffer:x.stencil,colorSpace:e.outputColorSpace,samples:x.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await r.requestReferenceSpace(a),st.setContext(r),st.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function K(Y){for(let re=0;re<Y.removed.length;re++){let Ee=Y.removed[re],oe=b.indexOf(Ee);oe>=0&&(b[oe]=null,v[oe].disconnect(Ee))}for(let re=0;re<Y.added.length;re++){let Ee=Y.added[re],oe=b.indexOf(Ee);if(oe===-1){for(let ze=0;ze<v.length;ze++)if(ze>=b.length){b.push(Ee),oe=ze;break}else if(b[ze]===null){b[ze]=Ee,oe=ze;break}if(oe===-1)break}let Ie=v[oe];Ie&&Ie.connect(Ee)}}let G=new P,ne=new P;function V(Y,re,Ee){G.setFromMatrixPosition(re.matrixWorld),ne.setFromMatrixPosition(Ee.matrixWorld);let oe=G.distanceTo(ne),Ie=re.projectionMatrix.elements,ze=Ee.projectionMatrix.elements,Ne=Ie[14]/(Ie[10]-1),je=Ie[14]/(Ie[10]+1),$=(Ie[9]+1)/Ie[5],ie=(Ie[9]-1)/Ie[5],R=(Ie[8]-1)/Ie[0],Te=(ze[8]+1)/ze[0],Q=Ne*R,xe=Ne*Te,se=oe/(-R+Te),De=se*-R;if(re.matrixWorld.decompose(Y.position,Y.quaternion,Y.scale),Y.translateX(De),Y.translateZ(se),Y.matrixWorld.compose(Y.position,Y.quaternion,Y.scale),Y.matrixWorldInverse.copy(Y.matrixWorld).invert(),Ie[10]===-1)Y.projectionMatrix.copy(re.projectionMatrix),Y.projectionMatrixInverse.copy(re.projectionMatrixInverse);else{let fe=Ne+se,T=je+se,_=Q-De,U=xe+(oe-De),X=$*je/T*fe,J=ie*je/T*fe;Y.projectionMatrix.makePerspective(_,U,X,J,fe,T),Y.projectionMatrixInverse.copy(Y.projectionMatrix).invert()}}function ae(Y,re){re===null?Y.matrixWorld.copy(Y.matrix):Y.matrixWorld.multiplyMatrices(re.matrixWorld,Y.matrix),Y.matrixWorldInverse.copy(Y.matrixWorld).invert()}this.updateCamera=function(Y){if(r===null)return;let re=Y.near,Ee=Y.far;g.texture!==null&&(g.depthNear>0&&(re=g.depthNear),g.depthFar>0&&(Ee=g.depthFar)),M.near=I.near=C.near=re,M.far=I.far=C.far=Ee,(k!==M.near||B!==M.far)&&(r.updateRenderState({depthNear:M.near,depthFar:M.far}),k=M.near,B=M.far),C.layers.mask=Y.layers.mask|2,I.layers.mask=Y.layers.mask|4,M.layers.mask=C.layers.mask|I.layers.mask;let oe=Y.parent,Ie=M.cameras;ae(M,oe);for(let ze=0;ze<Ie.length;ze++)ae(Ie[ze],oe);Ie.length===2?V(M,C,I):M.projectionMatrix.copy(C.projectionMatrix),me(Y,M,oe)};function me(Y,re,Ee){Ee===null?Y.matrix.copy(re.matrixWorld):(Y.matrix.copy(Ee.matrixWorld),Y.matrix.invert(),Y.matrix.multiply(re.matrixWorld)),Y.matrix.decompose(Y.position,Y.quaternion,Y.scale),Y.updateMatrixWorld(!0),Y.projectionMatrix.copy(re.projectionMatrix),Y.projectionMatrixInverse.copy(re.projectionMatrixInverse),Y.isPerspectiveCamera&&(Y.fov=sa*2*Math.atan(1/Y.projectionMatrix.elements[5]),Y.zoom=1)}this.getCamera=function(){return M},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(Y){l=Y,d!==null&&(d.fixedFoveation=Y),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=Y)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(M)};let _e=null;function He(Y,re){if(h=re.getViewerPose(c||o),m=re,h!==null){let Ee=h.views;f!==null&&(e.setRenderTargetFramebuffer(y,f.framebuffer),e.setRenderTarget(y));let oe=!1;Ee.length!==M.cameras.length&&(M.cameras.length=0,oe=!0);for(let ze=0;ze<Ee.length;ze++){let Ne=Ee[ze],je=null;if(f!==null)je=f.getViewport(Ne);else{let ie=u.getViewSubImage(d,Ne);je=ie.viewport,ze===0&&(e.setRenderTargetTextures(y,ie.colorTexture,d.ignoreDepthValues?void 0:ie.depthStencilTexture),e.setRenderTarget(y))}let $=E[ze];$===void 0&&($=new $t,$.layers.enable(ze),$.viewport=new Mt,E[ze]=$),$.matrix.fromArray(Ne.transform.matrix),$.matrix.decompose($.position,$.quaternion,$.scale),$.projectionMatrix.fromArray(Ne.projectionMatrix),$.projectionMatrixInverse.copy($.projectionMatrix).invert(),$.viewport.set(je.x,je.y,je.width,je.height),ze===0&&(M.matrix.copy($.matrix),M.matrix.decompose(M.position,M.quaternion,M.scale)),oe===!0&&M.cameras.push($)}let Ie=r.enabledFeatures;if(Ie&&Ie.includes("depth-sensing")){let ze=u.getDepthInformation(Ee[0]);ze&&ze.isValid&&ze.texture&&g.init(e,ze,r.renderState)}}for(let Ee=0;Ee<v.length;Ee++){let oe=b[Ee],Ie=v[Ee];oe!==null&&Ie!==void 0&&Ie.update(oe,re,c||o)}_e&&_e(Y,re),re.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:re}),m=null}let st=new sf;st.setAnimationLoop(He),this.setAnimationLoop=function(Y){_e=Y},this.dispose=function(){}}},mr=new Gt,Jx=new Ae;function jx(i,e){function t(x,p){x.matrixAutoUpdate===!0&&x.updateMatrix(),p.value.copy(x.matrix)}function n(x,p){p.color.getRGB(x.fogColor.value,$c(i)),p.isFog?(x.fogNear.value=p.near,x.fogFar.value=p.far):p.isFogExp2&&(x.fogDensity.value=p.density)}function r(x,p,y,v,b){p.isMeshBasicMaterial||p.isMeshLambertMaterial?s(x,p):p.isMeshToonMaterial?(s(x,p),u(x,p)):p.isMeshPhongMaterial?(s(x,p),h(x,p)):p.isMeshStandardMaterial?(s(x,p),d(x,p),p.isMeshPhysicalMaterial&&f(x,p,b)):p.isMeshMatcapMaterial?(s(x,p),m(x,p)):p.isMeshDepthMaterial?s(x,p):p.isMeshDistanceMaterial?(s(x,p),g(x,p)):p.isMeshNormalMaterial?s(x,p):p.isLineBasicMaterial?(o(x,p),p.isLineDashedMaterial&&a(x,p)):p.isPointsMaterial?l(x,p,y,v):p.isSpriteMaterial?c(x,p):p.isShadowMaterial?(x.color.value.copy(p.color),x.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function s(x,p){x.opacity.value=p.opacity,p.color&&x.diffuse.value.copy(p.color),p.emissive&&x.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(x.map.value=p.map,t(p.map,x.mapTransform)),p.alphaMap&&(x.alphaMap.value=p.alphaMap,t(p.alphaMap,x.alphaMapTransform)),p.bumpMap&&(x.bumpMap.value=p.bumpMap,t(p.bumpMap,x.bumpMapTransform),x.bumpScale.value=p.bumpScale,p.side===qt&&(x.bumpScale.value*=-1)),p.normalMap&&(x.normalMap.value=p.normalMap,t(p.normalMap,x.normalMapTransform),x.normalScale.value.copy(p.normalScale),p.side===qt&&x.normalScale.value.negate()),p.displacementMap&&(x.displacementMap.value=p.displacementMap,t(p.displacementMap,x.displacementMapTransform),x.displacementScale.value=p.displacementScale,x.displacementBias.value=p.displacementBias),p.emissiveMap&&(x.emissiveMap.value=p.emissiveMap,t(p.emissiveMap,x.emissiveMapTransform)),p.specularMap&&(x.specularMap.value=p.specularMap,t(p.specularMap,x.specularMapTransform)),p.alphaTest>0&&(x.alphaTest.value=p.alphaTest);let y=e.get(p),v=y.envMap,b=y.envMapRotation;v&&(x.envMap.value=v,mr.copy(b),mr.x*=-1,mr.y*=-1,mr.z*=-1,v.isCubeTexture&&v.isRenderTargetTexture===!1&&(mr.y*=-1,mr.z*=-1),x.envMapRotation.value.setFromMatrix4(Jx.makeRotationFromEuler(mr)),x.flipEnvMap.value=v.isCubeTexture&&v.isRenderTargetTexture===!1?-1:1,x.reflectivity.value=p.reflectivity,x.ior.value=p.ior,x.refractionRatio.value=p.refractionRatio),p.lightMap&&(x.lightMap.value=p.lightMap,x.lightMapIntensity.value=p.lightMapIntensity,t(p.lightMap,x.lightMapTransform)),p.aoMap&&(x.aoMap.value=p.aoMap,x.aoMapIntensity.value=p.aoMapIntensity,t(p.aoMap,x.aoMapTransform))}function o(x,p){x.diffuse.value.copy(p.color),x.opacity.value=p.opacity,p.map&&(x.map.value=p.map,t(p.map,x.mapTransform))}function a(x,p){x.dashSize.value=p.dashSize,x.totalSize.value=p.dashSize+p.gapSize,x.scale.value=p.scale}function l(x,p,y,v){x.diffuse.value.copy(p.color),x.opacity.value=p.opacity,x.size.value=p.size*y,x.scale.value=v*.5,p.map&&(x.map.value=p.map,t(p.map,x.uvTransform)),p.alphaMap&&(x.alphaMap.value=p.alphaMap,t(p.alphaMap,x.alphaMapTransform)),p.alphaTest>0&&(x.alphaTest.value=p.alphaTest)}function c(x,p){x.diffuse.value.copy(p.color),x.opacity.value=p.opacity,x.rotation.value=p.rotation,p.map&&(x.map.value=p.map,t(p.map,x.mapTransform)),p.alphaMap&&(x.alphaMap.value=p.alphaMap,t(p.alphaMap,x.alphaMapTransform)),p.alphaTest>0&&(x.alphaTest.value=p.alphaTest)}function h(x,p){x.specular.value.copy(p.specular),x.shininess.value=Math.max(p.shininess,1e-4)}function u(x,p){p.gradientMap&&(x.gradientMap.value=p.gradientMap)}function d(x,p){x.metalness.value=p.metalness,p.metalnessMap&&(x.metalnessMap.value=p.metalnessMap,t(p.metalnessMap,x.metalnessMapTransform)),x.roughness.value=p.roughness,p.roughnessMap&&(x.roughnessMap.value=p.roughnessMap,t(p.roughnessMap,x.roughnessMapTransform)),p.envMap&&(x.envMapIntensity.value=p.envMapIntensity)}function f(x,p,y){x.ior.value=p.ior,p.sheen>0&&(x.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),x.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(x.sheenColorMap.value=p.sheenColorMap,t(p.sheenColorMap,x.sheenColorMapTransform)),p.sheenRoughnessMap&&(x.sheenRoughnessMap.value=p.sheenRoughnessMap,t(p.sheenRoughnessMap,x.sheenRoughnessMapTransform))),p.clearcoat>0&&(x.clearcoat.value=p.clearcoat,x.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(x.clearcoatMap.value=p.clearcoatMap,t(p.clearcoatMap,x.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(x.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,t(p.clearcoatRoughnessMap,x.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(x.clearcoatNormalMap.value=p.clearcoatNormalMap,t(p.clearcoatNormalMap,x.clearcoatNormalMapTransform),x.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===qt&&x.clearcoatNormalScale.value.negate())),p.dispersion>0&&(x.dispersion.value=p.dispersion),p.iridescence>0&&(x.iridescence.value=p.iridescence,x.iridescenceIOR.value=p.iridescenceIOR,x.iridescenceThicknessMinimum.value=p.iridescenceThicknessRange[0],x.iridescenceThicknessMaximum.value=p.iridescenceThicknessRange[1],p.iridescenceMap&&(x.iridescenceMap.value=p.iridescenceMap,t(p.iridescenceMap,x.iridescenceMapTransform)),p.iridescenceThicknessMap&&(x.iridescenceThicknessMap.value=p.iridescenceThicknessMap,t(p.iridescenceThicknessMap,x.iridescenceThicknessMapTransform))),p.transmission>0&&(x.transmission.value=p.transmission,x.transmissionSamplerMap.value=y.texture,x.transmissionSamplerSize.value.set(y.width,y.height),p.transmissionMap&&(x.transmissionMap.value=p.transmissionMap,t(p.transmissionMap,x.transmissionMapTransform)),x.thickness.value=p.thickness,p.thicknessMap&&(x.thicknessMap.value=p.thicknessMap,t(p.thicknessMap,x.thicknessMapTransform)),x.attenuationDistance.value=p.attenuationDistance,x.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(x.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(x.anisotropyMap.value=p.anisotropyMap,t(p.anisotropyMap,x.anisotropyMapTransform))),x.specularIntensity.value=p.specularIntensity,x.specularColor.value.copy(p.specularColor),p.specularColorMap&&(x.specularColorMap.value=p.specularColorMap,t(p.specularColorMap,x.specularColorMapTransform)),p.specularIntensityMap&&(x.specularIntensityMap.value=p.specularIntensityMap,t(p.specularIntensityMap,x.specularIntensityMapTransform))}function m(x,p){p.matcap&&(x.matcap.value=p.matcap)}function g(x,p){let y=e.get(p).light;x.referencePosition.value.setFromMatrixPosition(y.matrixWorld),x.nearDistance.value=y.shadow.camera.near,x.farDistance.value=y.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:r}}function Qx(i,e,t,n){let r={},s={},o=[],a=i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);function l(y,v){let b=v.program;n.uniformBlockBinding(y,b)}function c(y,v){let b=r[y.id];b===void 0&&(m(y),b=h(y),r[y.id]=b,y.addEventListener("dispose",x));let A=v.program;n.updateUBOMapping(y,A);let w=e.render.frame;s[y.id]!==w&&(d(y),s[y.id]=w)}function h(y){let v=u();y.__bindingPointIndex=v;let b=i.createBuffer(),A=y.__size,w=y.usage;return i.bindBuffer(i.UNIFORM_BUFFER,b),i.bufferData(i.UNIFORM_BUFFER,A,w),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,v,b),b}function u(){for(let y=0;y<a;y++)if(o.indexOf(y)===-1)return o.push(y),y;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function d(y){let v=r[y.id],b=y.uniforms,A=y.__cache;i.bindBuffer(i.UNIFORM_BUFFER,v);for(let w=0,C=b.length;w<C;w++){let I=Array.isArray(b[w])?b[w]:[b[w]];for(let E=0,M=I.length;E<M;E++){let k=I[E];if(f(k,w,E,A)===!0){let B=k.__offset,O=Array.isArray(k.value)?k.value:[k.value],H=0;for(let K=0;K<O.length;K++){let G=O[K],ne=g(G);typeof G=="number"||typeof G=="boolean"?(k.__data[0]=G,i.bufferSubData(i.UNIFORM_BUFFER,B+H,k.__data)):G.isMatrix3?(k.__data[0]=G.elements[0],k.__data[1]=G.elements[1],k.__data[2]=G.elements[2],k.__data[3]=0,k.__data[4]=G.elements[3],k.__data[5]=G.elements[4],k.__data[6]=G.elements[5],k.__data[7]=0,k.__data[8]=G.elements[6],k.__data[9]=G.elements[7],k.__data[10]=G.elements[8],k.__data[11]=0):(G.toArray(k.__data,H),H+=ne.storage/Float32Array.BYTES_PER_ELEMENT)}i.bufferSubData(i.UNIFORM_BUFFER,B,k.__data)}}}i.bindBuffer(i.UNIFORM_BUFFER,null)}function f(y,v,b,A){let w=y.value,C=v+"_"+b;if(A[C]===void 0)return typeof w=="number"||typeof w=="boolean"?A[C]=w:A[C]=w.clone(),!0;{let I=A[C];if(typeof w=="number"||typeof w=="boolean"){if(I!==w)return A[C]=w,!0}else if(I.equals(w)===!1)return I.copy(w),!0}return!1}function m(y){let v=y.uniforms,b=0,A=16;for(let C=0,I=v.length;C<I;C++){let E=Array.isArray(v[C])?v[C]:[v[C]];for(let M=0,k=E.length;M<k;M++){let B=E[M],O=Array.isArray(B.value)?B.value:[B.value];for(let H=0,K=O.length;H<K;H++){let G=O[H],ne=g(G),V=b%A,ae=V%ne.boundary,me=V+ae;b+=ae,me!==0&&A-me<ne.storage&&(b+=A-me),B.__data=new Float32Array(ne.storage/Float32Array.BYTES_PER_ELEMENT),B.__offset=b,b+=ne.storage}}}let w=b%A;return w>0&&(b+=A-w),y.__size=b,y.__cache={},this}function g(y){let v={boundary:0,storage:0};return typeof y=="number"||typeof y=="boolean"?(v.boundary=4,v.storage=4):y.isVector2?(v.boundary=8,v.storage=8):y.isVector3||y.isColor?(v.boundary=16,v.storage=12):y.isVector4?(v.boundary=16,v.storage=16):y.isMatrix3?(v.boundary=48,v.storage=48):y.isMatrix4?(v.boundary=64,v.storage=64):y.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",y),v}function x(y){let v=y.target;v.removeEventListener("dispose",x);let b=o.indexOf(v.__bindingPointIndex);o.splice(b,1),i.deleteBuffer(r[v.id]),delete r[v.id],delete s[v.id]}function p(){for(let y in r)i.deleteBuffer(r[y]);o=[],r={},s={}}return{bind:l,update:c,dispose:p}}var Sl=class{constructor(e={}){let{canvas:t=wd(),context:n=null,depth:r=!0,stencil:s=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reverseDepthBuffer:d=!1}=e;this.isWebGLRenderer=!0;let f;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");f=n.getContextAttributes().alpha}else f=o;let m=new Uint32Array(4),g=new Int32Array(4),x=null,p=null,y=[],v=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this._outputColorSpace=At,this.toneMapping=mi,this.toneMappingExposure=1;let b=this,A=!1,w=0,C=0,I=null,E=-1,M=null,k=new Mt,B=new Mt,O=null,H=new Re(0),K=0,G=t.width,ne=t.height,V=1,ae=null,me=null,_e=new Mt(0,0,G,ne),He=new Mt(0,0,G,ne),st=!1,Y=new Gr,re=!1,Ee=!1,oe=new Ae,Ie=new Ae,ze=new P,Ne=new Mt,je={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},$=!1;function ie(){return I===null?V:1}let R=n;function Te(S,D){return t.getContext(S,D)}try{let S={alpha:!0,depth:r,stencil:s,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"171"}`),t.addEventListener("webglcontextlost",Z,!1),t.addEventListener("webglcontextrestored",pe,!1),t.addEventListener("webglcontextcreationerror",de,!1),R===null){let D="webgl2";if(R=Te(D,S),R===null)throw Te(D)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(S){throw console.error("THREE.WebGLRenderer: "+S.message),S}let Q,xe,se,De,fe,T,_,U,X,J,q,we,ce,ge,Ke,te,be,Le,Oe,ve,Je,We,gt,L;function ue(){Q=new gg(R),Q.init(),We=new Yx(R,Q),xe=new ug(R,Q,e,We),se=new Xx(R,Q),xe.reverseDepthBuffer&&d&&se.buffers.depth.setReversed(!0),De=new bg(R),fe=new kx,T=new qx(R,Q,se,fe,xe,We,De),_=new dg(b),U=new mg(b),X=new T0(R),gt=new lg(R,X),J=new xg(R,X,De,gt),q=new _g(R,J,X,De),Oe=new vg(R,xe,T),te=new hg(fe),we=new Px(b,_,U,Q,xe,gt,te),ce=new jx(b,fe),ge=new Dx,Ke=new Bx(Q),Le=new ag(b,_,U,se,q,f,l),be=new Vx(b,q,xe),L=new Qx(R,De,xe,se),ve=new cg(R,Q,De),Je=new yg(R,Q,De),De.programs=we.programs,b.capabilities=xe,b.extensions=Q,b.properties=fe,b.renderLists=ge,b.shadowMap=be,b.state=se,b.info=De}ue();let W=new pu(b,R);this.xr=W,this.getContext=function(){return R},this.getContextAttributes=function(){return R.getContextAttributes()},this.forceContextLoss=function(){let S=Q.get("WEBGL_lose_context");S&&S.loseContext()},this.forceContextRestore=function(){let S=Q.get("WEBGL_lose_context");S&&S.restoreContext()},this.getPixelRatio=function(){return V},this.setPixelRatio=function(S){S!==void 0&&(V=S,this.setSize(G,ne,!1))},this.getSize=function(S){return S.set(G,ne)},this.setSize=function(S,D,F=!0){if(W.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}G=S,ne=D,t.width=Math.floor(S*V),t.height=Math.floor(D*V),F===!0&&(t.style.width=S+"px",t.style.height=D+"px"),this.setViewport(0,0,S,D)},this.getDrawingBufferSize=function(S){return S.set(G*V,ne*V).floor()},this.setDrawingBufferSize=function(S,D,F){G=S,ne=D,V=F,t.width=Math.floor(S*F),t.height=Math.floor(D*F),this.setViewport(0,0,S,D)},this.getCurrentViewport=function(S){return S.copy(k)},this.getViewport=function(S){return S.copy(_e)},this.setViewport=function(S,D,F,z){S.isVector4?_e.set(S.x,S.y,S.z,S.w):_e.set(S,D,F,z),se.viewport(k.copy(_e).multiplyScalar(V).round())},this.getScissor=function(S){return S.copy(He)},this.setScissor=function(S,D,F,z){S.isVector4?He.set(S.x,S.y,S.z,S.w):He.set(S,D,F,z),se.scissor(B.copy(He).multiplyScalar(V).round())},this.getScissorTest=function(){return st},this.setScissorTest=function(S){se.setScissorTest(st=S)},this.setOpaqueSort=function(S){ae=S},this.setTransparentSort=function(S){me=S},this.getClearColor=function(S){return S.copy(Le.getClearColor())},this.setClearColor=function(){Le.setClearColor.apply(Le,arguments)},this.getClearAlpha=function(){return Le.getClearAlpha()},this.setClearAlpha=function(){Le.setClearAlpha.apply(Le,arguments)},this.clear=function(S=!0,D=!0,F=!0){let z=0;if(S){let N=!1;if(I!==null){let ee=I.texture.format;N=ee===Wa||ee===Va||ee===Ga}if(N){let ee=I.texture.type,he=ee===Kn||ee===Fi||ee===Zr||ee===hr||ee===za||ee===Ba,ye=Le.getClearColor(),Se=Le.getClearAlpha(),Fe=ye.r,Be=ye.g,Pe=ye.b;he?(m[0]=Fe,m[1]=Be,m[2]=Pe,m[3]=Se,R.clearBufferuiv(R.COLOR,0,m)):(g[0]=Fe,g[1]=Be,g[2]=Pe,g[3]=Se,R.clearBufferiv(R.COLOR,0,g))}else z|=R.COLOR_BUFFER_BIT}D&&(z|=R.DEPTH_BUFFER_BIT),F&&(z|=R.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),R.clear(z)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",Z,!1),t.removeEventListener("webglcontextrestored",pe,!1),t.removeEventListener("webglcontextcreationerror",de,!1),Le.dispose(),ge.dispose(),Ke.dispose(),fe.dispose(),_.dispose(),U.dispose(),q.dispose(),gt.dispose(),L.dispose(),we.dispose(),W.dispose(),W.removeEventListener("sessionstart",rh),W.removeEventListener("sessionend",sh),Zi.stop()};function Z(S){S.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),A=!0}function pe(){console.log("THREE.WebGLRenderer: Context Restored."),A=!1;let S=De.autoReset,D=be.enabled,F=be.autoUpdate,z=be.needsUpdate,N=be.type;ue(),De.autoReset=S,be.enabled=D,be.autoUpdate=F,be.needsUpdate=z,be.type=N}function de(S){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",S.statusMessage)}function Ve(S){let D=S.target;D.removeEventListener("dispose",Ve),wt(D)}function wt(S){Yt(S),fe.remove(S)}function Yt(S){let D=fe.get(S).programs;D!==void 0&&(D.forEach(function(F){we.releaseProgram(F)}),S.isShaderMaterial&&we.releaseShaderCache(S))}this.renderBufferDirect=function(S,D,F,z,N,ee){D===null&&(D=je);let he=N.isMesh&&N.matrixWorld.determinant()<0,ye=dp(S,D,F,z,N);se.setMaterial(z,he);let Se=F.index,Fe=1;if(z.wireframe===!0){if(Se=J.getWireframeAttribute(F),Se===void 0)return;Fe=2}let Be=F.drawRange,Pe=F.attributes.position,Qe=Be.start*Fe,ot=(Be.start+Be.count)*Fe;ee!==null&&(Qe=Math.max(Qe,ee.start*Fe),ot=Math.min(ot,(ee.start+ee.count)*Fe)),Se!==null?(Qe=Math.max(Qe,0),ot=Math.min(ot,Se.count)):Pe!=null&&(Qe=Math.max(Qe,0),ot=Math.min(ot,Pe.count));let Ct=ot-Qe;if(Ct<0||Ct===1/0)return;gt.setup(N,z,ye,F,Se);let Tt,nt=ve;if(Se!==null&&(Tt=X.get(Se),nt=Je,nt.setIndex(Tt)),N.isMesh)z.wireframe===!0?(se.setLineWidth(z.wireframeLinewidth*ie()),nt.setMode(R.LINES)):nt.setMode(R.TRIANGLES);else if(N.isLine){let ke=z.linewidth;ke===void 0&&(ke=1),se.setLineWidth(ke*ie()),N.isLineSegments?nt.setMode(R.LINES):N.isLineLoop?nt.setMode(R.LINE_LOOP):nt.setMode(R.LINE_STRIP)}else N.isPoints?nt.setMode(R.POINTS):N.isSprite&&nt.setMode(R.TRIANGLES);if(N.isBatchedMesh)if(N._multiDrawInstances!==null)nt.renderMultiDrawInstances(N._multiDrawStarts,N._multiDrawCounts,N._multiDrawCount,N._multiDrawInstances);else if(Q.get("WEBGL_multi_draw"))nt.renderMultiDraw(N._multiDrawStarts,N._multiDrawCounts,N._multiDrawCount);else{let ke=N._multiDrawStarts,Wt=N._multiDrawCounts,at=N._multiDrawCount,Ln=Se?X.get(Se).bytesPerElement:1,Er=fe.get(z).currentProgram.getUniforms();for(let xn=0;xn<at;xn++)Er.setValue(R,"_gl_DrawID",xn),nt.render(ke[xn]/Ln,Wt[xn])}else if(N.isInstancedMesh)nt.renderInstances(Qe,Ct,N.count);else if(F.isInstancedBufferGeometry){let ke=F._maxInstanceCount!==void 0?F._maxInstanceCount:1/0,Wt=Math.min(F.instanceCount,ke);nt.renderInstances(Qe,Ct,Wt)}else nt.render(Qe,Ct)};function ut(S,D,F){S.transparent===!0&&S.side===Ut&&S.forceSinglePass===!1?(S.side=qt,S.needsUpdate=!0,Co(S,D,F),S.side=oi,S.needsUpdate=!0,Co(S,D,F),S.side=Ut):Co(S,D,F)}this.compile=function(S,D,F=null){F===null&&(F=S),p=Ke.get(F),p.init(D),v.push(p),F.traverseVisible(function(N){N.isLight&&N.layers.test(D.layers)&&(p.pushLight(N),N.castShadow&&p.pushShadow(N))}),S!==F&&S.traverseVisible(function(N){N.isLight&&N.layers.test(D.layers)&&(p.pushLight(N),N.castShadow&&p.pushShadow(N))}),p.setupLights();let z=new Set;return S.traverse(function(N){if(!(N.isMesh||N.isPoints||N.isLine||N.isSprite))return;let ee=N.material;if(ee)if(Array.isArray(ee))for(let he=0;he<ee.length;he++){let ye=ee[he];ut(ye,F,N),z.add(ye)}else ut(ee,F,N),z.add(ee)}),v.pop(),p=null,z},this.compileAsync=function(S,D,F=null){let z=this.compile(S,D,F);return new Promise(N=>{function ee(){if(z.forEach(function(he){fe.get(he).currentProgram.isReady()&&z.delete(he)}),z.size===0){N(S);return}setTimeout(ee,10)}Q.get("KHR_parallel_shader_compile")!==null?ee():setTimeout(ee,10)})};let kn=null;function jn(S){kn&&kn(S)}function rh(){Zi.stop()}function sh(){Zi.start()}let Zi=new sf;Zi.setAnimationLoop(jn),typeof self<"u"&&Zi.setContext(self),this.setAnimationLoop=function(S){kn=S,W.setAnimationLoop(S),S===null?Zi.stop():Zi.start()},W.addEventListener("sessionstart",rh),W.addEventListener("sessionend",sh),this.render=function(S,D){if(D!==void 0&&D.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(A===!0)return;if(S.matrixWorldAutoUpdate===!0&&S.updateMatrixWorld(),D.parent===null&&D.matrixWorldAutoUpdate===!0&&D.updateMatrixWorld(),W.enabled===!0&&W.isPresenting===!0&&(W.cameraAutoUpdate===!0&&W.updateCamera(D),D=W.getCamera()),S.isScene===!0&&S.onBeforeRender(b,S,D,I),p=Ke.get(S,v.length),p.init(D),v.push(p),Ie.multiplyMatrices(D.projectionMatrix,D.matrixWorldInverse),Y.setFromProjectionMatrix(Ie),Ee=this.localClippingEnabled,re=te.init(this.clippingPlanes,Ee),x=ge.get(S,y.length),x.init(),y.push(x),W.enabled===!0&&W.isPresenting===!0){let ee=b.xr.getDepthSensingMesh();ee!==null&&Kl(ee,D,-1/0,b.sortObjects)}Kl(S,D,0,b.sortObjects),x.finish(),b.sortObjects===!0&&x.sort(ae,me),$=W.enabled===!1||W.isPresenting===!1||W.hasDepthSensing()===!1,$&&Le.addToRenderList(x,S),this.info.render.frame++,re===!0&&te.beginShadows();let F=p.state.shadowsArray;be.render(F,S,D),re===!0&&te.endShadows(),this.info.autoReset===!0&&this.info.reset();let z=x.opaque,N=x.transmissive;if(p.setupLights(),D.isArrayCamera){let ee=D.cameras;if(N.length>0)for(let he=0,ye=ee.length;he<ye;he++){let Se=ee[he];ah(z,N,S,Se)}$&&Le.render(S);for(let he=0,ye=ee.length;he<ye;he++){let Se=ee[he];oh(x,S,Se,Se.viewport)}}else N.length>0&&ah(z,N,S,D),$&&Le.render(S),oh(x,S,D);I!==null&&(T.updateMultisampleRenderTarget(I),T.updateRenderTargetMipmap(I)),S.isScene===!0&&S.onAfterRender(b,S,D),gt.resetDefaultState(),E=-1,M=null,v.pop(),v.length>0?(p=v[v.length-1],re===!0&&te.setGlobalState(b.clippingPlanes,p.state.camera)):p=null,y.pop(),y.length>0?x=y[y.length-1]:x=null};function Kl(S,D,F,z){if(S.visible===!1)return;if(S.layers.test(D.layers)){if(S.isGroup)F=S.renderOrder;else if(S.isLOD)S.autoUpdate===!0&&S.update(D);else if(S.isLight)p.pushLight(S),S.castShadow&&p.pushShadow(S);else if(S.isSprite){if(!S.frustumCulled||Y.intersectsSprite(S)){z&&Ne.setFromMatrixPosition(S.matrixWorld).applyMatrix4(Ie);let he=q.update(S),ye=S.material;ye.visible&&x.push(S,he,ye,F,Ne.z,null)}}else if((S.isMesh||S.isLine||S.isPoints)&&(!S.frustumCulled||Y.intersectsObject(S))){let he=q.update(S),ye=S.material;if(z&&(S.boundingSphere!==void 0?(S.boundingSphere===null&&S.computeBoundingSphere(),Ne.copy(S.boundingSphere.center)):(he.boundingSphere===null&&he.computeBoundingSphere(),Ne.copy(he.boundingSphere.center)),Ne.applyMatrix4(S.matrixWorld).applyMatrix4(Ie)),Array.isArray(ye)){let Se=he.groups;for(let Fe=0,Be=Se.length;Fe<Be;Fe++){let Pe=Se[Fe],Qe=ye[Pe.materialIndex];Qe&&Qe.visible&&x.push(S,he,Qe,F,Ne.z,Pe)}}else ye.visible&&x.push(S,he,ye,F,Ne.z,null)}}let ee=S.children;for(let he=0,ye=ee.length;he<ye;he++)Kl(ee[he],D,F,z)}function oh(S,D,F,z){let N=S.opaque,ee=S.transmissive,he=S.transparent;p.setupLightsView(F),re===!0&&te.setGlobalState(b.clippingPlanes,F),z&&se.viewport(k.copy(z)),N.length>0&&Ro(N,D,F),ee.length>0&&Ro(ee,D,F),he.length>0&&Ro(he,D,F),se.buffers.depth.setTest(!0),se.buffers.depth.setMask(!0),se.buffers.color.setMask(!0),se.setPolygonOffset(!1)}function ah(S,D,F,z){if((F.isScene===!0?F.overrideMaterial:null)!==null)return;p.state.transmissionRenderTarget[z.id]===void 0&&(p.state.transmissionRenderTarget[z.id]=new Vn(1,1,{generateMipmaps:!0,type:Q.has("EXT_color_buffer_half_float")||Q.has("EXT_color_buffer_float")?$r:Kn,minFilter:Oi,samples:4,stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:et.workingColorSpace}));let ee=p.state.transmissionRenderTarget[z.id],he=z.viewport||k;ee.setSize(he.z,he.w);let ye=b.getRenderTarget();b.setRenderTarget(ee),b.getClearColor(H),K=b.getClearAlpha(),K<1&&b.setClearColor(16777215,.5),b.clear(),$&&Le.render(F);let Se=b.toneMapping;b.toneMapping=mi;let Fe=z.viewport;if(z.viewport!==void 0&&(z.viewport=void 0),p.setupLightsView(z),re===!0&&te.setGlobalState(b.clippingPlanes,z),Ro(S,F,z),T.updateMultisampleRenderTarget(ee),T.updateRenderTargetMipmap(ee),Q.has("WEBGL_multisampled_render_to_texture")===!1){let Be=!1;for(let Pe=0,Qe=D.length;Pe<Qe;Pe++){let ot=D[Pe],Ct=ot.object,Tt=ot.geometry,nt=ot.material,ke=ot.group;if(nt.side===Ut&&Ct.layers.test(z.layers)){let Wt=nt.side;nt.side=qt,nt.needsUpdate=!0,lh(Ct,F,z,Tt,nt,ke),nt.side=Wt,nt.needsUpdate=!0,Be=!0}}Be===!0&&(T.updateMultisampleRenderTarget(ee),T.updateRenderTargetMipmap(ee))}b.setRenderTarget(ye),b.setClearColor(H,K),Fe!==void 0&&(z.viewport=Fe),b.toneMapping=Se}function Ro(S,D,F){let z=D.isScene===!0?D.overrideMaterial:null;for(let N=0,ee=S.length;N<ee;N++){let he=S[N],ye=he.object,Se=he.geometry,Fe=z===null?he.material:z,Be=he.group;ye.layers.test(F.layers)&&lh(ye,D,F,Se,Fe,Be)}}function lh(S,D,F,z,N,ee){S.onBeforeRender(b,D,F,z,N,ee),S.modelViewMatrix.multiplyMatrices(F.matrixWorldInverse,S.matrixWorld),S.normalMatrix.getNormalMatrix(S.modelViewMatrix),N.onBeforeRender(b,D,F,z,S,ee),N.transparent===!0&&N.side===Ut&&N.forceSinglePass===!1?(N.side=qt,N.needsUpdate=!0,b.renderBufferDirect(F,D,z,N,S,ee),N.side=oi,N.needsUpdate=!0,b.renderBufferDirect(F,D,z,N,S,ee),N.side=Ut):b.renderBufferDirect(F,D,z,N,S,ee),S.onAfterRender(b,D,F,z,N,ee)}function Co(S,D,F){D.isScene!==!0&&(D=je);let z=fe.get(S),N=p.state.lights,ee=p.state.shadowsArray,he=N.state.version,ye=we.getParameters(S,N.state,ee,D,F),Se=we.getProgramCacheKey(ye),Fe=z.programs;z.environment=S.isMeshStandardMaterial?D.environment:null,z.fog=D.fog,z.envMap=(S.isMeshStandardMaterial?U:_).get(S.envMap||z.environment),z.envMapRotation=z.environment!==null&&S.envMap===null?D.environmentRotation:S.envMapRotation,Fe===void 0&&(S.addEventListener("dispose",Ve),Fe=new Map,z.programs=Fe);let Be=Fe.get(Se);if(Be!==void 0){if(z.currentProgram===Be&&z.lightsStateVersion===he)return uh(S,ye),Be}else ye.uniforms=we.getUniforms(S),S.onBeforeCompile(ye,b),Be=we.acquireProgram(ye,Se),Fe.set(Se,Be),z.uniforms=ye.uniforms;let Pe=z.uniforms;return(!S.isShaderMaterial&&!S.isRawShaderMaterial||S.clipping===!0)&&(Pe.clippingPlanes=te.uniform),uh(S,ye),z.needsLights=pp(S),z.lightsStateVersion=he,z.needsLights&&(Pe.ambientLightColor.value=N.state.ambient,Pe.lightProbe.value=N.state.probe,Pe.directionalLights.value=N.state.directional,Pe.directionalLightShadows.value=N.state.directionalShadow,Pe.spotLights.value=N.state.spot,Pe.spotLightShadows.value=N.state.spotShadow,Pe.rectAreaLights.value=N.state.rectArea,Pe.ltc_1.value=N.state.rectAreaLTC1,Pe.ltc_2.value=N.state.rectAreaLTC2,Pe.pointLights.value=N.state.point,Pe.pointLightShadows.value=N.state.pointShadow,Pe.hemisphereLights.value=N.state.hemi,Pe.directionalShadowMap.value=N.state.directionalShadowMap,Pe.directionalShadowMatrix.value=N.state.directionalShadowMatrix,Pe.spotShadowMap.value=N.state.spotShadowMap,Pe.spotLightMatrix.value=N.state.spotLightMatrix,Pe.spotLightMap.value=N.state.spotLightMap,Pe.pointShadowMap.value=N.state.pointShadowMap,Pe.pointShadowMatrix.value=N.state.pointShadowMatrix),z.currentProgram=Be,z.uniformsList=null,Be}function ch(S){if(S.uniformsList===null){let D=S.currentProgram.getUniforms();S.uniformsList=es.seqWithValue(D.seq,S.uniforms)}return S.uniformsList}function uh(S,D){let F=fe.get(S);F.outputColorSpace=D.outputColorSpace,F.batching=D.batching,F.batchingColor=D.batchingColor,F.instancing=D.instancing,F.instancingColor=D.instancingColor,F.instancingMorph=D.instancingMorph,F.skinning=D.skinning,F.morphTargets=D.morphTargets,F.morphNormals=D.morphNormals,F.morphColors=D.morphColors,F.morphTargetsCount=D.morphTargetsCount,F.numClippingPlanes=D.numClippingPlanes,F.numIntersection=D.numClipIntersection,F.vertexAlphas=D.vertexAlphas,F.vertexTangents=D.vertexTangents,F.toneMapping=D.toneMapping}function dp(S,D,F,z,N){D.isScene!==!0&&(D=je),T.resetTextureUnits();let ee=D.fog,he=z.isMeshStandardMaterial?D.environment:null,ye=I===null?b.outputColorSpace:I.isXRRenderTarget===!0?I.texture.colorSpace:ai,Se=(z.isMeshStandardMaterial?U:_).get(z.envMap||he),Fe=z.vertexColors===!0&&!!F.attributes.color&&F.attributes.color.itemSize===4,Be=!!F.attributes.tangent&&(!!z.normalMap||z.anisotropy>0),Pe=!!F.morphAttributes.position,Qe=!!F.morphAttributes.normal,ot=!!F.morphAttributes.color,Ct=mi;z.toneMapped&&(I===null||I.isXRRenderTarget===!0)&&(Ct=b.toneMapping);let Tt=F.morphAttributes.position||F.morphAttributes.normal||F.morphAttributes.color,nt=Tt!==void 0?Tt.length:0,ke=fe.get(z),Wt=p.state.lights;if(re===!0&&(Ee===!0||S!==M)){let en=S===M&&z.id===E;te.setState(z,S,en)}let at=!1;z.version===ke.__version?(ke.needsLights&&ke.lightsStateVersion!==Wt.state.version||ke.outputColorSpace!==ye||N.isBatchedMesh&&ke.batching===!1||!N.isBatchedMesh&&ke.batching===!0||N.isBatchedMesh&&ke.batchingColor===!0&&N.colorTexture===null||N.isBatchedMesh&&ke.batchingColor===!1&&N.colorTexture!==null||N.isInstancedMesh&&ke.instancing===!1||!N.isInstancedMesh&&ke.instancing===!0||N.isSkinnedMesh&&ke.skinning===!1||!N.isSkinnedMesh&&ke.skinning===!0||N.isInstancedMesh&&ke.instancingColor===!0&&N.instanceColor===null||N.isInstancedMesh&&ke.instancingColor===!1&&N.instanceColor!==null||N.isInstancedMesh&&ke.instancingMorph===!0&&N.morphTexture===null||N.isInstancedMesh&&ke.instancingMorph===!1&&N.morphTexture!==null||ke.envMap!==Se||z.fog===!0&&ke.fog!==ee||ke.numClippingPlanes!==void 0&&(ke.numClippingPlanes!==te.numPlanes||ke.numIntersection!==te.numIntersection)||ke.vertexAlphas!==Fe||ke.vertexTangents!==Be||ke.morphTargets!==Pe||ke.morphNormals!==Qe||ke.morphColors!==ot||ke.toneMapping!==Ct||ke.morphTargetsCount!==nt)&&(at=!0):(at=!0,ke.__version=z.version);let Ln=ke.currentProgram;at===!0&&(Ln=Co(z,D,N));let Er=!1,xn=!1,ms=!1,bt=Ln.getUniforms(),Mn=ke.uniforms;if(se.useProgram(Ln.program)&&(Er=!0,xn=!0,ms=!0),z.id!==E&&(E=z.id,xn=!0),Er||M!==S){se.buffers.depth.getReversed()?(oe.copy(S.projectionMatrix),Ad(oe),Rd(oe),bt.setValue(R,"projectionMatrix",oe)):bt.setValue(R,"projectionMatrix",S.projectionMatrix),bt.setValue(R,"viewMatrix",S.matrixWorldInverse);let hn=bt.map.cameraPosition;hn!==void 0&&hn.setValue(R,ze.setFromMatrixPosition(S.matrixWorld)),xe.logarithmicDepthBuffer&&bt.setValue(R,"logDepthBufFC",2/(Math.log(S.far+1)/Math.LN2)),(z.isMeshPhongMaterial||z.isMeshToonMaterial||z.isMeshLambertMaterial||z.isMeshBasicMaterial||z.isMeshStandardMaterial||z.isShaderMaterial)&&bt.setValue(R,"isOrthographic",S.isOrthographicCamera===!0),M!==S&&(M=S,xn=!0,ms=!0)}if(N.isSkinnedMesh){bt.setOptional(R,N,"bindMatrix"),bt.setOptional(R,N,"bindMatrixInverse");let en=N.skeleton;en&&(en.boneTexture===null&&en.computeBoneTexture(),bt.setValue(R,"boneTexture",en.boneTexture,T))}N.isBatchedMesh&&(bt.setOptional(R,N,"batchingTexture"),bt.setValue(R,"batchingTexture",N._matricesTexture,T),bt.setOptional(R,N,"batchingIdTexture"),bt.setValue(R,"batchingIdTexture",N._indirectTexture,T),bt.setOptional(R,N,"batchingColorTexture"),N._colorsTexture!==null&&bt.setValue(R,"batchingColorTexture",N._colorsTexture,T));let Sn=F.morphAttributes;if((Sn.position!==void 0||Sn.normal!==void 0||Sn.color!==void 0)&&Oe.update(N,F,Ln),(xn||ke.receiveShadow!==N.receiveShadow)&&(ke.receiveShadow=N.receiveShadow,bt.setValue(R,"receiveShadow",N.receiveShadow)),z.isMeshGouraudMaterial&&z.envMap!==null&&(Mn.envMap.value=Se,Mn.flipEnvMap.value=Se.isCubeTexture&&Se.isRenderTargetTexture===!1?-1:1),z.isMeshStandardMaterial&&z.envMap===null&&D.environment!==null&&(Mn.envMapIntensity.value=D.environmentIntensity),xn&&(bt.setValue(R,"toneMappingExposure",b.toneMappingExposure),ke.needsLights&&fp(Mn,ms),ee&&z.fog===!0&&ce.refreshFogUniforms(Mn,ee),ce.refreshMaterialUniforms(Mn,z,V,ne,p.state.transmissionRenderTarget[S.id]),es.upload(R,ch(ke),Mn,T)),z.isShaderMaterial&&z.uniformsNeedUpdate===!0&&(es.upload(R,ch(ke),Mn,T),z.uniformsNeedUpdate=!1),z.isSpriteMaterial&&bt.setValue(R,"center",N.center),bt.setValue(R,"modelViewMatrix",N.modelViewMatrix),bt.setValue(R,"normalMatrix",N.normalMatrix),bt.setValue(R,"modelMatrix",N.matrixWorld),z.isShaderMaterial||z.isRawShaderMaterial){let en=z.uniformsGroups;for(let hn=0,Zl=en.length;hn<Zl;hn++){let $i=en[hn];L.update($i,Ln),L.bind($i,Ln)}}return Ln}function fp(S,D){S.ambientLightColor.needsUpdate=D,S.lightProbe.needsUpdate=D,S.directionalLights.needsUpdate=D,S.directionalLightShadows.needsUpdate=D,S.pointLights.needsUpdate=D,S.pointLightShadows.needsUpdate=D,S.spotLights.needsUpdate=D,S.spotLightShadows.needsUpdate=D,S.rectAreaLights.needsUpdate=D,S.hemisphereLights.needsUpdate=D}function pp(S){return S.isMeshLambertMaterial||S.isMeshToonMaterial||S.isMeshPhongMaterial||S.isMeshStandardMaterial||S.isShadowMaterial||S.isShaderMaterial&&S.lights===!0}this.getActiveCubeFace=function(){return w},this.getActiveMipmapLevel=function(){return C},this.getRenderTarget=function(){return I},this.setRenderTargetTextures=function(S,D,F){fe.get(S.texture).__webglTexture=D,fe.get(S.depthTexture).__webglTexture=F;let z=fe.get(S);z.__hasExternalTextures=!0,z.__autoAllocateDepthBuffer=F===void 0,z.__autoAllocateDepthBuffer||Q.has("WEBGL_multisampled_render_to_texture")===!0&&(console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),z.__useRenderToTexture=!1)},this.setRenderTargetFramebuffer=function(S,D){let F=fe.get(S);F.__webglFramebuffer=D,F.__useDefaultFramebuffer=D===void 0},this.setRenderTarget=function(S,D=0,F=0){I=S,w=D,C=F;let z=!0,N=null,ee=!1,he=!1;if(S){let Se=fe.get(S);if(Se.__useDefaultFramebuffer!==void 0)se.bindFramebuffer(R.FRAMEBUFFER,null),z=!1;else if(Se.__webglFramebuffer===void 0)T.setupRenderTarget(S);else if(Se.__hasExternalTextures)T.rebindTextures(S,fe.get(S.texture).__webglTexture,fe.get(S.depthTexture).__webglTexture);else if(S.depthBuffer){let Pe=S.depthTexture;if(Se.__boundDepthTexture!==Pe){if(Pe!==null&&fe.has(Pe)&&(S.width!==Pe.image.width||S.height!==Pe.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");T.setupDepthRenderbuffer(S)}}let Fe=S.texture;(Fe.isData3DTexture||Fe.isDataArrayTexture||Fe.isCompressedArrayTexture)&&(he=!0);let Be=fe.get(S).__webglFramebuffer;S.isWebGLCubeRenderTarget?(Array.isArray(Be[D])?N=Be[D][F]:N=Be[D],ee=!0):S.samples>0&&T.useMultisampledRTT(S)===!1?N=fe.get(S).__webglMultisampledFramebuffer:Array.isArray(Be)?N=Be[F]:N=Be,k.copy(S.viewport),B.copy(S.scissor),O=S.scissorTest}else k.copy(_e).multiplyScalar(V).floor(),B.copy(He).multiplyScalar(V).floor(),O=st;if(se.bindFramebuffer(R.FRAMEBUFFER,N)&&z&&se.drawBuffers(S,N),se.viewport(k),se.scissor(B),se.setScissorTest(O),ee){let Se=fe.get(S.texture);R.framebufferTexture2D(R.FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_CUBE_MAP_POSITIVE_X+D,Se.__webglTexture,F)}else if(he){let Se=fe.get(S.texture),Fe=D||0;R.framebufferTextureLayer(R.FRAMEBUFFER,R.COLOR_ATTACHMENT0,Se.__webglTexture,F||0,Fe)}E=-1},this.readRenderTargetPixels=function(S,D,F,z,N,ee,he){if(!(S&&S.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let ye=fe.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&he!==void 0&&(ye=ye[he]),ye){se.bindFramebuffer(R.FRAMEBUFFER,ye);try{let Se=S.texture,Fe=Se.format,Be=Se.type;if(!xe.textureFormatReadable(Fe)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!xe.textureTypeReadable(Be)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}D>=0&&D<=S.width-z&&F>=0&&F<=S.height-N&&R.readPixels(D,F,z,N,We.convert(Fe),We.convert(Be),ee)}finally{let Se=I!==null?fe.get(I).__webglFramebuffer:null;se.bindFramebuffer(R.FRAMEBUFFER,Se)}}},this.readRenderTargetPixelsAsync=async function(S,D,F,z,N,ee,he){if(!(S&&S.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let ye=fe.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&he!==void 0&&(ye=ye[he]),ye){let Se=S.texture,Fe=Se.format,Be=Se.type;if(!xe.textureFormatReadable(Fe))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!xe.textureTypeReadable(Be))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");if(D>=0&&D<=S.width-z&&F>=0&&F<=S.height-N){se.bindFramebuffer(R.FRAMEBUFFER,ye);let Pe=R.createBuffer();R.bindBuffer(R.PIXEL_PACK_BUFFER,Pe),R.bufferData(R.PIXEL_PACK_BUFFER,ee.byteLength,R.STREAM_READ),R.readPixels(D,F,z,N,We.convert(Fe),We.convert(Be),0);let Qe=I!==null?fe.get(I).__webglFramebuffer:null;se.bindFramebuffer(R.FRAMEBUFFER,Qe);let ot=R.fenceSync(R.SYNC_GPU_COMMANDS_COMPLETE,0);return R.flush(),await Td(R,ot,4),R.bindBuffer(R.PIXEL_PACK_BUFFER,Pe),R.getBufferSubData(R.PIXEL_PACK_BUFFER,0,ee),R.deleteBuffer(Pe),R.deleteSync(ot),ee}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(S,D=null,F=0){S.isTexture!==!0&&(dr("WebGLRenderer: copyFramebufferToTexture function signature has changed."),D=arguments[0]||null,S=arguments[1]);let z=Math.pow(2,-F),N=Math.floor(S.image.width*z),ee=Math.floor(S.image.height*z),he=D!==null?D.x:0,ye=D!==null?D.y:0;T.setTexture2D(S,0),R.copyTexSubImage2D(R.TEXTURE_2D,F,0,0,he,ye,N,ee),se.unbindTexture()};let mp=R.createFramebuffer(),gp=R.createFramebuffer();this.copyTextureToTexture=function(S,D,F=null,z=null,N=0,ee=null){S.isTexture!==!0&&(dr("WebGLRenderer: copyTextureToTexture function signature has changed."),z=arguments[0]||null,S=arguments[1],D=arguments[2],ee=arguments[3]||0,F=null),ee===null&&(N!==0?(dr("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),ee=N,N=0):ee=0);let he,ye,Se,Fe,Be,Pe,Qe,ot,Ct,Tt=S.isCompressedTexture?S.mipmaps[ee]:S.image;if(F!==null)he=F.max.x-F.min.x,ye=F.max.y-F.min.y,Se=F.isBox3?F.max.z-F.min.z:1,Fe=F.min.x,Be=F.min.y,Pe=F.isBox3?F.min.z:0;else{let Sn=Math.pow(2,-N);he=Math.floor(Tt.width*Sn),ye=Math.floor(Tt.height*Sn),S.isDataArrayTexture?Se=Tt.depth:S.isData3DTexture?Se=Math.floor(Tt.depth*Sn):Se=1,Fe=0,Be=0,Pe=0}z!==null?(Qe=z.x,ot=z.y,Ct=z.z):(Qe=0,ot=0,Ct=0);let nt=We.convert(D.format),ke=We.convert(D.type),Wt;D.isData3DTexture?(T.setTexture3D(D,0),Wt=R.TEXTURE_3D):D.isDataArrayTexture||D.isCompressedArrayTexture?(T.setTexture2DArray(D,0),Wt=R.TEXTURE_2D_ARRAY):(T.setTexture2D(D,0),Wt=R.TEXTURE_2D),R.pixelStorei(R.UNPACK_FLIP_Y_WEBGL,D.flipY),R.pixelStorei(R.UNPACK_PREMULTIPLY_ALPHA_WEBGL,D.premultiplyAlpha),R.pixelStorei(R.UNPACK_ALIGNMENT,D.unpackAlignment);let at=R.getParameter(R.UNPACK_ROW_LENGTH),Ln=R.getParameter(R.UNPACK_IMAGE_HEIGHT),Er=R.getParameter(R.UNPACK_SKIP_PIXELS),xn=R.getParameter(R.UNPACK_SKIP_ROWS),ms=R.getParameter(R.UNPACK_SKIP_IMAGES);R.pixelStorei(R.UNPACK_ROW_LENGTH,Tt.width),R.pixelStorei(R.UNPACK_IMAGE_HEIGHT,Tt.height),R.pixelStorei(R.UNPACK_SKIP_PIXELS,Fe),R.pixelStorei(R.UNPACK_SKIP_ROWS,Be),R.pixelStorei(R.UNPACK_SKIP_IMAGES,Pe);let bt=S.isDataArrayTexture||S.isData3DTexture,Mn=D.isDataArrayTexture||D.isData3DTexture;if(S.isDepthTexture){let Sn=fe.get(S),en=fe.get(D),hn=fe.get(Sn.__renderTarget),Zl=fe.get(en.__renderTarget);se.bindFramebuffer(R.READ_FRAMEBUFFER,hn.__webglFramebuffer),se.bindFramebuffer(R.DRAW_FRAMEBUFFER,Zl.__webglFramebuffer);for(let $i=0;$i<Se;$i++)bt&&(R.framebufferTextureLayer(R.READ_FRAMEBUFFER,R.COLOR_ATTACHMENT0,fe.get(S).__webglTexture,N,Pe+$i),R.framebufferTextureLayer(R.DRAW_FRAMEBUFFER,R.COLOR_ATTACHMENT0,fe.get(D).__webglTexture,ee,Ct+$i)),R.blitFramebuffer(Fe,Be,he,ye,Qe,ot,he,ye,R.DEPTH_BUFFER_BIT,R.NEAREST);se.bindFramebuffer(R.READ_FRAMEBUFFER,null),se.bindFramebuffer(R.DRAW_FRAMEBUFFER,null)}else if(N!==0||S.isRenderTargetTexture||fe.has(S)){let Sn=fe.get(S),en=fe.get(D);se.bindFramebuffer(R.READ_FRAMEBUFFER,mp),se.bindFramebuffer(R.DRAW_FRAMEBUFFER,gp);for(let hn=0;hn<Se;hn++)bt?R.framebufferTextureLayer(R.READ_FRAMEBUFFER,R.COLOR_ATTACHMENT0,Sn.__webglTexture,N,Pe+hn):R.framebufferTexture2D(R.READ_FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_2D,Sn.__webglTexture,N),Mn?R.framebufferTextureLayer(R.DRAW_FRAMEBUFFER,R.COLOR_ATTACHMENT0,en.__webglTexture,ee,Ct+hn):R.framebufferTexture2D(R.DRAW_FRAMEBUFFER,R.COLOR_ATTACHMENT0,R.TEXTURE_2D,en.__webglTexture,ee),N!==0?R.blitFramebuffer(Fe,Be,he,ye,Qe,ot,he,ye,R.COLOR_BUFFER_BIT,R.NEAREST):Mn?R.copyTexSubImage3D(Wt,ee,Qe,ot,Ct+hn,Fe,Be,he,ye):R.copyTexSubImage2D(Wt,ee,Qe,ot,Fe,Be,he,ye);se.bindFramebuffer(R.READ_FRAMEBUFFER,null),se.bindFramebuffer(R.DRAW_FRAMEBUFFER,null)}else Mn?S.isDataTexture||S.isData3DTexture?R.texSubImage3D(Wt,ee,Qe,ot,Ct,he,ye,Se,nt,ke,Tt.data):D.isCompressedArrayTexture?R.compressedTexSubImage3D(Wt,ee,Qe,ot,Ct,he,ye,Se,nt,Tt.data):R.texSubImage3D(Wt,ee,Qe,ot,Ct,he,ye,Se,nt,ke,Tt):S.isDataTexture?R.texSubImage2D(R.TEXTURE_2D,ee,Qe,ot,he,ye,nt,ke,Tt.data):S.isCompressedTexture?R.compressedTexSubImage2D(R.TEXTURE_2D,ee,Qe,ot,Tt.width,Tt.height,nt,Tt.data):R.texSubImage2D(R.TEXTURE_2D,ee,Qe,ot,he,ye,nt,ke,Tt);R.pixelStorei(R.UNPACK_ROW_LENGTH,at),R.pixelStorei(R.UNPACK_IMAGE_HEIGHT,Ln),R.pixelStorei(R.UNPACK_SKIP_PIXELS,Er),R.pixelStorei(R.UNPACK_SKIP_ROWS,xn),R.pixelStorei(R.UNPACK_SKIP_IMAGES,ms),ee===0&&D.generateMipmaps&&R.generateMipmap(Wt),se.unbindTexture()},this.copyTextureToTexture3D=function(S,D,F=null,z=null,N=0){return S.isTexture!==!0&&(dr("WebGLRenderer: copyTextureToTexture3D function signature has changed."),F=arguments[0]||null,z=arguments[1]||null,S=arguments[2],D=arguments[3],N=arguments[4]||0),dr('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),this.copyTextureToTexture(S,D,F,z,N)},this.initRenderTarget=function(S){fe.get(S).__webglFramebuffer===void 0&&T.setupRenderTarget(S)},this.initTexture=function(S){S.isCubeTexture?T.setTextureCube(S,0):S.isData3DTexture?T.setTexture3D(S,0):S.isDataArrayTexture||S.isCompressedArrayTexture?T.setTexture2DArray(S,0):T.setTexture2D(S,0),se.unbindTexture()},this.resetState=function(){w=0,C=0,I=null,se.reset(),gt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Gn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorspace=et._getDrawingBufferColorSpace(e),t.unpackColorSpace=et._getUnpackColorSpace()}};function Lt(i,e=!1){let t=i[0].index!==null,n=new Set(Object.keys(i[0].attributes)),r=new Set(Object.keys(i[0].morphAttributes)),s={},o={},a=i[0].morphTargetsRelative,l=new Rt,c=0;for(let h=0;h<i.length;++h){let u=i[h],d=0;if(t!==(u.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let f in u.attributes){if(!n.has(f))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+f+'" attribute exists among all geometries, or in none of them.'),null;s[f]===void 0&&(s[f]=[]),s[f].push(u.attributes[f]),d++}if(d!==n.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(a!==u.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let f in u.morphAttributes){if(!r.has(f))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;o[f]===void 0&&(o[f]=[]),o[f].push(u.morphAttributes[f])}if(e){let f;if(t)f=u.index.count;else if(u.attributes.position!==void 0)f=u.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;l.addGroup(c,f,h),c+=f}}if(t){let h=0,u=[];for(let d=0;d<i.length;++d){let f=i[d].index;for(let m=0;m<f.count;++m)u.push(f.getX(m)+h);h+=i[d].attributes.position.count}l.setIndex(u)}for(let h in s){let u=uf(s[h]);if(!u)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;l.setAttribute(h,u)}for(let h in o){let u=o[h][0].length;if(u===0)break;l.morphAttributes=l.morphAttributes||{},l.morphAttributes[h]=[];for(let d=0;d<u;++d){let f=[];for(let g=0;g<o[h].length;++g)f.push(o[h][g][d]);let m=uf(f);if(!m)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;l.morphAttributes[h].push(m)}}return l}function uf(i){let e,t,n,r=-1,s=0;for(let c=0;c<i.length;++c){let h=i[c];if(e===void 0&&(e=h.array.constructor),e!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(t===void 0&&(t=h.itemSize),t!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(n===void 0&&(n=h.normalized),n!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(r===-1&&(r=h.gpuType),r!==h.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;s+=h.count*t}let o=new e(s),a=new pt(o,t,n),l=0;for(let c=0;c<i.length;++c){let h=i[c];if(h.isInterleavedBufferAttribute){let u=l/t;for(let d=0,f=h.count;d<f;d++)for(let m=0;m<t;m++){let g=h.getComponent(d,m);a.setComponent(d+u,m,g)}}else o.set(h.array,l);l+=h.count*t}return r!==void 0&&(a.gpuType=r),a}var Qt=(i,e,t,n,r,s,o,a)=>({who:e,hall:i,door:t,rug:n,keep:{shape:r,c:s,name:o,says:a}}),zi=[Qt("homes1","mara",9063218,3496314,"box",13148224,"A pair of old brass scales","One pan is bent. A note under it says: \u201CNever sell these.\u201D"),Qt("homes1","ilse",2779770,9717322,"tall",8374464,"A bottle with no label","It is still closed. The dust on it is older than the bar."),Qt("homes1","pip",13208114,4157288,"box",9422079,"A shuttle folded out of paper","The nose is worn flat from landings on this table."),Qt("homes1","juno",3496314,11567162,"box",9717322,"A flight log","Every line is filled in, except the last one."),Qt("homes1","oskar",8022616,7166592,"ball",12611658,"A lump of ore, worn smooth","Forty years in one pocket will do that."),Qt("homes1","hal",6122309,13208114,"ball",14725200,"A very small melon","It has a blanket. It has a name, too: \u201CNumber One\u201D."),Qt("homes1","amina",11567162,7166592,"box",15788760,"A pile of drawings","All of them are planets. In one, the planet waves back."),Qt("homes1","edda",5016138,9067066,"tall",6792530,"A bean in a glass","It has a stick to lean on, and a card with the date."),Qt("homes2","tomas",12084268,3496314,"box",9081502,"Half a music box","The other half lies beside it in a row of forty pieces, all in order."),Qt("homes2","noor",8374464,3496314,"box",15134195,"A white cup","\u201CWorld\u2019s second best doctor,\u201D it says. There is no story to it that she will tell."),Qt("homes2","lena",9717322,8374464,"ball",15769808,"A ball of wool","A very long scarf hangs from it, over the chair and out of sight."),Qt("homes2","viktor",4872818,3817804,"box",15134195,"A stamp that says PAID","It lies exactly in the middle of the table. You feel that you should not touch it."),Qt("homes2","bea",9717322,13148224,"ball",15261888,"Three onions on a plate","Real ones. She counts them every evening."),Qt("homes2","rui",4157288,9717322,"tall",9067066,"An empty stand for a guitar","It has been dusted today."),Qt("homes2","nia",3096412,6122309,"box",2962236,"A second radio","It is switched on, very quietly. So she does not sleep all that much."),Qt("homes2",null,7042176,7042176,"box",7042176,"Nothing","")],Vt={half:2.6,deep:5,each:5.2,start:.3,door:1.3,d:21.2,w:15.4};function ns(i){let e=zi.filter(t=>t.hall===i.hall).indexOf(i);return{q:e%2?1:-1,v:Vt.start+Vt.each*(Math.floor(e/2)+.5)}}var Me={r:46,wide:8,high:4,wall:.4,door:2.6,doorHigh:2.9},on=6963240,$n=13148224,pn=9717322,Bi=3496314,xi=4673114,gu=15134195,yr=8374464,is=2962236,br=9081502,hf=5016138,Tl=16767392,Ce=(i,e,t,n,r,s,o=0,a=!1)=>({kind:"box",u:i,v:e,w:t,d:n,h:r,c:s,...o?{y:o,soft:!0}:{},...a?{glow:a}:{}}),ey=Array.from({length:9},(i,e)=>[-3.6+e%3*2.6,4.5+Math.floor(e/3)*1.6]),vr=[1.9,3.9,5.9,7.9],ty=Array.from({length:18},(i,e)=>[-4+e%6*1.6+(e%6>2?.5:-.5),3.4+Math.floor(e/6)*1.7]),df=(i,e,t,n)=>[Ce(i,e,t,1.5,.58,9067066),{kind:"crop",u:i,v:e,y:.58,w:t-.4,d:1.1,sort:n},Ce(i,e,t-.3,.12,.06,16763120,2.75,!0),Ce(i-t/2+.1,e,.05,.05,2.3,xi,.51),Ce(i+t/2-.1,e,.05,.05,2.3,xi,.51)],xu=(i,e,t)=>{let n=Math.round(t/1.9),r=Math.floor(t/1.05);return[Ce(i,e,t,1.1,.27,br),...[1.2,2.35,3.5].map(s=>Ce(i,e,t,1.1,.07,br,s)),...Array.from({length:n+1},(s,o)=>Ce(i-t/2+o*t/n,e,.09,1.12,3.5,12084268,.51)),...[.52,1.27,2.42].flatMap((s,o)=>Array.from({length:r},(a,l)=>l).filter(a=>(a*7+o*5+Math.round(i))%6).map(a=>Ce(i-t/2+.6+a*1.03,e,.8,.8,.5+(a*3+o)%4*.09,[12084268,6258069,9075260,6122309,br][(a+o*2)%5],s)))]},ny=(i,e,t)=>[Ce(i,e,1.7,1.5,.7,xi),...Array.from({length:16},(n,r)=>({kind:"ball",look:"rough",u:i-.55+r%4*.36,v:e-.48+Math.floor(r/4)*.32,y:.72+r*5%3*.09,r:.24,c:t}))];function ff(i){let e=Vt,t=[{kind:"rug",u:0,v:10.2,w:1.8,d:18,c:8014394},Ce(0,21.1,2.4,.14,2.5,br),Ce(0,21.02,.05,.05,2.4,is,.02),Ce(0,21.02,1.4,.05,.12,16767392,2.62,!0)],n=12105393,r=[0,1,2,3].map(s=>e.start+e.each*(s+.5));for(let s of[-1,1]){let o=.02;for(let a of[...r,1/0]){let l=Math.min(a-e.door/2,e.d-.02);t.push(Ce(s*e.half,(o+l)/2,.2,l-o,3.4,n)),a<e.d&&t.push(Ce(s*e.half,a,.2,e.door,1.1,n,2.3),Ce(s*(e.half-.11),a,.03,e.door+.24,.12,br,2.3),Ce(s*(e.half-.13),a+1,.06,.16,.22,16767392,1.8,!0)),o=a+e.door/2}for(let a of[1,2,3])t.push(Ce(s*(e.half+.1+e.deep/2),e.start+e.each*a,e.deep-.04,.2,3.4,n));for(let a of[0,1,2])t.push({kind:"plant",u:s*2.1,v:e.start+e.each*(a+1)})}for(let s of zi.filter(o=>o.hall===i&&o.who)){let{q:o,v:a}=ns(s),l=h=>o*(e.half+.1+h),c=s.keep;t.push({kind:"rug",u:l(2),v:a,w:2,d:2.2,c:s.rug},{kind:"bed",u:l(4.25),v:a-1.2,w:1.3,d:2.2,c:s.door},{kind:"table",u:l(4.1),v:a+1.5,r:.5,c:on},{kind:"chair",u:l(3.05),v:a+1.5,face:o>0?"right":"left",c:s.rug}),t.push({kind:"shelf",u:l(1.3),v:a+2.22,w:2,face:"out",goods:"books"},{kind:"lamp",u:l(.5),v:a-2.1}),t.push(c.shape==="ball"?{kind:"ball",u:l(4.1),v:a+1.5,y:.97,r:.16,c:c.c}:Ce(l(4.1),a+1.5,c.shape==="tall"?.12:.34,c.shape==="tall"?.12:.26,c.shape==="tall"?.36:.14,c.c,.82))}return t}var an=[{id:"trade",name:"Trade",s:16,side:"far",w:13,d:11.5,h:4.7,colour:12084268,light:16767392,things:[{kind:"counter",u:0,v:7.4,w:7,d:.9,c:12084268,top:3817804},{kind:"ores",u:1.9,v:7.4,w:2.4},{kind:"box",u:-2.4,v:7.4,y:1.08,w:.6,d:.5,h:.12,c:$n,soft:!0},{kind:"box",u:-2.4,v:7.4,y:1.2,w:.08,d:.08,h:.5,c:xi,soft:!0},{kind:"shelf",u:-3.4,v:11,w:4.6,face:"out",goods:"crates"},{kind:"shelf",u:3.4,v:11,w:4.6,face:"out",goods:"crates"},{kind:"crate",u:-5.8,v:9.6,c:6258069},{kind:"crate",u:-5.8,v:9.6,y:.92,c:9075260},{kind:"crate",u:5.8,v:9.6,c:12084268},{kind:"plant",u:5.9,v:.7},{kind:"plant",u:5.9,v:6.6}]},{id:"simulator",name:"Simulator",s:-1,side:"far",w:13,d:10,h:4.2,colour:5222600,light:13625087,things:[Ce(0,9.94,4.4,.06,.1,5888255,3.1,!0),{kind:"bench",u:-5.9,v:1.5,w:2,face:"right",c:Bi},{kind:"plant",u:5.9,v:.7,tall:!0}]},{id:"workshop",name:"Workshop",s:-20,side:"far",w:17,d:12,h:4.6,colour:9075260,light:16769712,things:[{kind:"counter",u:0,v:9.2,w:5.4,d:1,h:.95,c:xi,top:$n},{kind:"box",u:-1.6,v:9.2,y:.95,w:.5,d:.4,h:.35,c:12084268,soft:!0},{kind:"box",u:1.4,v:9.2,y:.95,w:.9,d:.3,h:.1,c:9081502,soft:!0},{kind:"shelf",u:0,v:11.6,w:7,face:"out",goods:"tools"},{kind:"crate",u:-7.7,v:10.8,c:6258069},{kind:"crate",u:-6.7,v:11.1,c:12084268},{kind:"crate",u:7.6,v:11.4,c:9075260}]},{id:"bar",name:"Bar",s:62,side:"near",w:18,d:12,h:3.8,colour:2779770,light:16764822,window:[-8.2,8.2],things:[{kind:"counter",u:-3.4,v:8,w:8,d:.8,h:1.05,c:on,top:$n},{kind:"box",u:1.08,v:9.5,w:.8,d:3.8,h:1.05,c:on},{kind:"box",u:1.08,v:9.5,y:1.05,w:.9,d:3.8,h:.07,c:$n,soft:!0},{kind:"shelf",u:-3.8,v:11.5,w:7,face:"out",goods:"bottles"},...[-6.6,-5.2,-3.8,-2.4,-1].map(i=>({kind:"stool",u:i,v:7.05,c:pn})),{kind:"table",u:5.4,v:2.9,r:.65,c:on},{kind:"chair",u:4.2,v:2.9,face:"right",c:pn},{kind:"chair",u:6.6,v:2.9,face:"left",c:pn},{kind:"table",u:5.4,v:6.3,r:.65,c:on},{kind:"chair",u:4.2,v:6.3,face:"right",c:pn},{kind:"chair",u:6.6,v:6.3,face:"left",c:pn},{kind:"table",u:-5.6,v:2.9,r:.65,c:on},{kind:"chair",u:-6.8,v:2.9,face:"right",c:Bi},{kind:"chair",u:-4.4,v:2.9,face:"left",c:Bi},{kind:"sofa",u:5.4,v:11.2,w:4,face:"out",c:7166592},{kind:"table",u:5.4,v:9.6,r:.5,h:.45,c:on},{kind:"plant",u:8.3,v:11.2,tall:!0},{kind:"plant",u:-8.3,v:.7,tall:!0},{kind:"lamp",u:8.3,v:.7}]},{id:"clinic",name:"Clinic",s:-54,side:"near",w:13,d:8,h:3.6,colour:8374464,light:15924223,window:[.4,5.9],things:[{kind:"bed",u:3.2,v:5.9,w:1.1,d:2.3,c:yr},{kind:"bed",u:5.4,v:5.9,w:1.1,d:2.3,c:yr},{kind:"box",u:4.3,v:6.8,w:.5,d:.5,h:.7,c:gu},{kind:"box",u:4.3,v:6.8,y:.7,w:.34,d:.06,h:.3,c:8385535,glow:!0,soft:!0},{kind:"counter",u:-2.6,v:5,w:2.8,d:.8,h:.95,c:gu,top:yr},{kind:"box",u:-3.3,v:5.05,y:.95,w:.7,d:.07,h:.42,c:2060166,glow:!0,soft:!0},{kind:"shelf",u:-2.6,v:7.5,w:3.6,face:"out",goods:"medicine"},{kind:"bench",u:-5.9,v:2.2,w:2.4,face:"right",c:yr},{kind:"plant",u:-6,v:.6},{kind:"plant",u:6,v:.7,tall:!0}]},{id:"room",name:"Your room",s:-84,side:"near",w:7.6,d:6.6,h:3.2,colour:7166592,light:16767392,window:[-3,3],things:[{kind:"rug",u:.4,v:3.2,w:3.2,d:2.6,c:8014394},{kind:"bed",u:-2.9,v:4.9,w:1.3,d:2.3,c:Bi},{kind:"box",u:-1.8,v:6.1,w:.5,d:.5,h:.55,c:on},{kind:"lamp",u:-.6,v:6.1},{kind:"box",u:1.9,v:6,w:2.4,d:.8,h:.76,c:on},{kind:"chair",u:1.9,v:5.1,face:"in",c:6122309},{kind:"shelf",u:-2.6,v:.3,w:2,face:"in",goods:"books"},{kind:"plant",u:3.3,v:4.6}]},{id:"homes1",name:"Homes 1\u201360",s:100,side:"far",w:Vt.w,d:Vt.d,h:3.4,colour:6122309,light:Tl,homes:!0,things:ff("homes1")},{id:"homes2",name:"Homes 61\u2013120",s:-112,side:"far",w:Vt.w,d:Vt.d,h:3.4,colour:6122309,light:Tl,homes:!0,things:ff("homes2")},{id:"gardens",name:"Gardens",s:38,side:"far",w:25,d:17,h:5.4,colour:hf,light:16773336,window:[2,12],things:[...[[-8.2,3.2,"cabbage"],[-8.2,6.6,"tomato"],[-8.2,10,"corn"],[-8.2,13.4,"cabbage"],[8.2,3.2,"melon"],[8.2,6.6,"tomato"],[8.2,10.4,"beans"]].flatMap(([i,e,t])=>df(i,e,6.4,t)),...df(-1.2,13.4,4.5,"corn"),{kind:"tree",at:"gardens",u:7.5,v:14.4},{kind:"bench",u:3.6,v:14.6,w:2,face:"right",c:9067066},{kind:"cyl",u:-11.5,v:15.9,r:.75,h:2.4,c:3496314},{kind:"cyl",u:-9.8,v:15.9,r:.75,h:2.4,c:3496314},{kind:"plant",u:3.4,v:1,tall:!0},Ce(0,9.3,2.2,.9,.8,9067066),{kind:"crop",u:-.4,v:9.3,y:.8,w:1.2,d:.6,sort:"melon"},Ce(.7,9.3,.6,.5,.26,13081162,.8)]},{id:"store",name:"Storehouse",s:-41,side:"far",w:18,d:15,h:5.2,colour:12084268,light:16769712,things:[...xu(-5.3,14.2,6.4),...xu(1.6,14.2,6),...xu(-6,10.4,5),...[[13.6,12611658],[11.3,14715466],[9,15265522],[6.7,16765514]].flatMap(([i,e])=>ny(7.6,i,e)),{kind:"counter",u:-4.6,v:4,w:3.6,d:.9,c:12084268,top:is},Ce(-5.4,4,.7,.07,.45,2060166,1.08,!0),Ce(1.6,8.6,2.4,2.4,.12,$n),Ce(1.6,8.6,2.1,2.1,.05,is,.52-.4),Ce(1.6,9.98,.12,.12,1.5,xi),Ce(1.6,9.95,.9,.08,.45,2060166,1.5,!0),{kind:"crate",u:-8.2,v:2.6,c:9075260},{kind:"crate",u:-8.2,v:3.7,c:6258069}]},{id:"school",name:"School",s:80,side:"far",w:16,d:11,h:4.6,colour:11567162,light:16773328,window:[-7.4,-3],things:[{kind:"rug",u:4.6,v:3,w:4.4,d:3.2,c:Bi},Ce(1.8,10.94,7.6,.08,1.7,2376762,1.1),Ce(1.8,10.86,7.9,.12,.08,on,1.02),Ce(1.8,10.9,7.9,.06,.08,on,2.8),...[[-1,12611658,.34],[.4,9422079,.46],[2,15259816,.28],[3.6,14262910,.52],[4.9,10134704,.2]].map(([i,e,t])=>({kind:"ball",look:"flat",u:i,v:10.87,y:1.95,r:t,c:e})),...ey.flatMap(([i,e],t)=>[Ce(i,e+.6,1.2,.5,.61,13081162),{kind:"chair",u:i,v:e,face:"in",c:[pn,Bi,6122309][t%3]},Ce(i+.1,e+.6,.3,.22,.02,15788760,.61)]),...[[-5,3,.5,12611658],[-2.4,4.2,.34,9422079],[.4,3.2,.62,15255696],[3.4,4.4,.28,10134704],[5.6,3.2,.42,8374464]].flatMap(([i,e,t,n])=>[{kind:"ball",u:i,v:e,y:3.4,r:t,c:n},Ce(i,e,.015,.015,1.2,xi,3.4)]),{kind:"shelf",u:7.7,v:6,w:4,face:"left",goods:"books"},{kind:"plant",u:-7.2,v:.9,tall:!0},{kind:"tree",at:"school",u:-6.4,v:9.4}]},{id:"machine",name:"Machine deck",s:-72,side:"far",w:21,d:16,h:6,colour:$n,light:Tl,things:[{kind:"cyl",u:0,v:10.4,r:2.6,h:.5,c:is},{kind:"cyl",u:0,v:10.4,y:.51,r:1.5,h:4.6,c:3108751,glow:!0},...[.6,2.6,4.6].map(i=>({kind:"cyl",u:0,v:10.4,y:i,r:1.9,h:.5,c:br})),...Array.from({length:6},(i,e)=>({kind:"cyl",u:Math.cos(e*1.047)*1.8,v:10.4+Math.sin(e*1.047)*1.8,y:.51,r:.12,h:4.6,c:$n})),...[4,7.2,10.4,13.6].flatMap(i=>[{kind:"cyl",u:-8.8,v:i,r:1,h:2.6,c:6258069},{kind:"cyl",u:-8.8,v:i,y:2.6,r:.5,h:.5,c:$n},Ce(-7.2,i,1.4,.25,.25,12084268,1)]),Ce(-6.5,8.8,.3,10.2,1.3,12084268),Ce(-4.2,10.4,4.2,.35,.35,12084268,.95),...[5,8.8,12.6].flatMap((i,e)=>[Ce(8.8,i,2.8,2.6,2.2,xi),Ce(7.37,i,.05,1.6,.9,[3526778,3526778,16756832][e],.9,!0),{kind:"cyl",u:8.8,v:i,y:2.2,r:.55,h:1.2,c:br}]),{kind:"counter",u:0,v:4.6,w:4.6,d:.9,h:.95,c:xi,top:is},...[2060166,2783818,8806431].map((i,e)=>Ce((e-1)*1.5,4.75,1.2,.07,.6,i,1.02,!0))]},{id:"council",name:"Council",s:118,side:"near",w:15,d:11,h:4.8,colour:pn,light:16771272,window:[-7,1.4],things:[{kind:"rug",u:-1,v:5.6,w:9,d:5,c:8010304},Ce(-1,5.6,5.6,1.9,.84,on),{kind:"ring",u:-1,v:5.6,y:1.8,r:1,c:8385535},...[-3,-1.6,-.4,1].flatMap(i=>[{kind:"chair",u:i,v:4.2,face:"in",c:pn},{kind:"chair",u:i,v:7,face:"out",c:pn}]),Ce(4.6,10.94,4.6,.08,2.4,is,.9),...[0,1,2,3].flatMap(i=>[Ce(3.2,10.87,1.2,.05,.4,[hf,Bi,$n,pn][i],2.75-i*.54,!0),Ce(5.2,10.87,2.4,.05,.12,10135485,2.89-i*.54,!0)]),{kind:"plant",u:6.8,v:.8,tall:!0},{kind:"plant",u:-6.8,v:.8,tall:!0}]},{id:"library",name:"Library",s:-128,side:"near",w:14,d:11,h:4.4,colour:Bi,light:16768168,things:[{kind:"rug",u:0,v:5.4,w:6,d:4.6,c:8014394},...[-4.6,4.6].map(i=>({kind:"shelf",u:i,v:10.7,w:4.3,face:"out",goods:"books"})),...[2.4,5.4,8.4].map(i=>({kind:"shelf",u:-6.7,v:i,w:2.6,face:"right",goods:"books"})),...[-1.6,1.9].flatMap(i=>[{kind:"table",u:i,v:5.4,r:.8,c:on},{kind:"chair",u:i-1.2,v:5.4,face:"right",c:6122309},{kind:"chair",u:i+1.2,v:5.4,face:"left",c:6122309}]),{kind:"lamp",u:-3.8,v:9},{kind:"lamp",u:3.4,v:9},...vr.flatMap(i=>[Ce(6.3,i,1,1.3,.95,on),Ce(6.3,i,.8,1.1,.03,16773592,.95,!0),Ce(6.3,i,.9,1.2,.03,11132118,1.6),...[-1,1].flatMap(e=>[-1,1].map(t=>Ce(6.3+e*.43,i+t*.58,.03,.03,.62,$n,.98)))])]},{id:"theatre",name:"Theatre",s:-105,side:"near",w:18,d:14,h:5.4,colour:pn,light:16764822,things:[Ce(0,12.1,13.6,3.4,.7,on),Ce(0,13.9,12,.1,4.2,8006196,.7),...Array.from({length:12},(i,e)=>Ce(-5.5+e,13.75,.42,.2,4.2,pn,.7)),Ce(-6.3,12.4,1.1,2.6,4.2,pn,.7),Ce(6.3,12.4,1.1,2.6,4.2,pn,.7),Ce(0,10.38,11,.06,.1,Tl,.6,!0),...ty.map(([i,e])=>({kind:"chair",u:i,v:e,face:"in",c:8006196}))]},{id:"baths",name:"Baths",s:136,side:"near",w:13,d:13,h:4.6,colour:yr,light:15924223,window:[-6,6],things:[Ce(0,7.6,8.4,7.4,.45,gu),Ce(0,7.6,7.6,6.6,.05,4176088,.51,!0),...Array.from({length:5},(i,e)=>Ce(-3+e*1.5,7.6,.06,6.4,.02,12578559,.55,!0)),{kind:"bench",u:-6.1,v:5,w:3,face:"right",c:yr},{kind:"bench",u:-6.1,v:9,w:3,face:"right",c:yr},{kind:"plant",u:5.9,v:1,tall:!0},{kind:"plant",u:5.9,v:12.3,tall:!0},{kind:"plant",u:-5.9,v:12.3,tall:!0}]}],rs=[{kind:"stall",side:"near",u:41,v:1,w:3,goods:"fruit",c:6130250},{kind:"stall",side:"far",u:-57,v:1,w:3.4,goods:"noodles",c:9717322},...[[27,"far"],[49,"near"],[50,"far"],[70,"far"],[90,"near"],[108,"near"],[130,"far"],[-33.5,"near"],[-49,"far"],[-66,"near"],[-80,"far"],[-94,"near"],[-103,"far"],[-122,"far"],[-138,"near"]].map(([i,e])=>({kind:"bench",side:e,u:i,v:.45,w:2.4,face:"in",c:9067066})),...[[6,"far"],[-6,"far"],[4.4,"near"],[-4.4,"near"],[25,"far"],[29.2,"far"],[44,"near"],[51.4,"near"],[48,"far"],[68,"far"],[88,"near"],[106,"near"],[128,"far"],[-31,"near"],[-46.6,"far"],[-64,"near"],[-78,"far"],[-92,"near"],[-100.8,"far"],[-120,"far"],[-136,"near"],[138,"near"],[122,"far"],[96,"near"]].map(([i,e],t)=>({kind:"plant",side:e,u:i,v:.5,tall:t%3===0}))],Hi=[{s:3.7,side:"far"},{s:142,side:"far"}],yu=[9,-10,46,72,-46,-72,108,-100];var mo=new P;function Rn(i,e,t,n,r,s){let o=2*Math.PI*r/4,a=Math.max(s-2*r,0),l=Math.PI/4;mo.copy(e),mo[n]=0,mo.normalize();let c=.5*o/(o+a),h=1-mo.angleTo(i)/l;return Math.sign(mo[t])===1?h*c:a/(o+a)+c+c*(1-h)}var Al=class extends Pt{constructor(e=1,t=1,n=1,r=2,s=.1){if(r=r*2+1,s=Math.min(e/2,t/2,n/2,s),super(1,1,1,r,r,r),r===1)return;let o=this.toNonIndexed();this.index=null,this.attributes.position=o.attributes.position,this.attributes.normal=o.attributes.normal,this.attributes.uv=o.attributes.uv;let a=new P,l=new P,c=new P(e,t,n).divideScalar(2).subScalar(s),h=this.attributes.position.array,u=this.attributes.normal.array,d=this.attributes.uv.array,f=h.length/6,m=new P,g=.5/r;for(let x=0,p=0;x<h.length;x+=3,p+=2)switch(a.fromArray(h,x),l.copy(a),l.x-=Math.sign(l.x)*g,l.y-=Math.sign(l.y)*g,l.z-=Math.sign(l.z)*g,l.normalize(),h[x+0]=c.x*Math.sign(a.x)+l.x*s,h[x+1]=c.y*Math.sign(a.y)+l.y*s,h[x+2]=c.z*Math.sign(a.z)+l.z*s,u[x+0]=l.x,u[x+1]=l.y,u[x+2]=l.z,Math.floor(x/f)){case 0:m.set(1,0,0),d[p+0]=Rn(m,l,"z","y",s,n),d[p+1]=1-Rn(m,l,"y","z",s,t);break;case 1:m.set(-1,0,0),d[p+0]=1-Rn(m,l,"z","y",s,n),d[p+1]=1-Rn(m,l,"y","z",s,t);break;case 2:m.set(0,1,0),d[p+0]=1-Rn(m,l,"x","z",s,e),d[p+1]=Rn(m,l,"z","x",s,n);break;case 3:m.set(0,-1,0),d[p+0]=1-Rn(m,l,"x","z",s,e),d[p+1]=1-Rn(m,l,"z","x",s,n);break;case 4:m.set(0,0,1),d[p+0]=1-Rn(m,l,"x","y",s,e),d[p+1]=1-Rn(m,l,"y","x",s,t);break;case 5:m.set(0,0,-1),d[p+0]=Rn(m,l,"x","y",s,e),d[p+1]=1-Rn(m,l,"y","x",s,t);break}}};function yi(i){let e=i>>>0;return()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}var gf=Math.PI*2,lt=(i,e,t)=>new P(i,e,t);var pf=new Map;function bu(i,e,t){let n=pf.get(i);if(n!==void 0)return n;if(n=null,typeof document<"u"){let r=document.createElement("canvas");r.width=r.height=e;let s=r.getContext("2d");s&&(t(s,yi(i.length*97+i.charCodeAt(1))),n=new qn(r),n.wrapS=n.wrapT=ki,n.anisotropy=8)}return pf.set(i,n),n}function Gi(i,e,t,n){let r=bu(`p${i} ${e} ${t} ${n}`,512,(s,o)=>{s.fillStyle=t,s.fillRect(0,0,512,512);let a=512/i,l=512/e;for(let c=0;c<e;c++)for(let h=0;h<i;h++){let u=o()<.25?2:1,d=o();s.fillStyle=`rgba(${d>.5?"255,255,255":"20,28,40"},${Math.abs(d-.5)*.28})`,s.fillRect(h*a,c*l,a*u,l),s.strokeStyle="rgba(15,20,28,.5)",s.lineWidth=2,s.strokeRect(h*a,c*l,a*u,l),s.fillStyle="rgba(15,20,28,.35)";for(let[m,g]of[[6,6],[a-6,6],[6,l-6],[a-6,l-6]])s.fillRect(h*a+m-1,c*l+g-1,2.5,2.5);if(o()>=n)continue;let f=s.createLinearGradient(0,c*l,0,c*l+l*1.6);f.addColorStop(0,"rgba(40,30,20,.35)"),f.addColorStop(1,"rgba(40,30,20,0)"),s.fillStyle=f,s.fillRect(h*a+o()*a*.6,c*l,a*.3,l*1.6)}});return r&&(r.colorSpace=At),r}var iy=()=>{let i=bu("foil",256,(e,t)=>{e.fillStyle="#888",e.fillRect(0,0,256,256);for(let n=0;n<260;n++){let r=t()*256,s=t()*256,o=8+t()*26,a=t()*6;e.fillStyle=t()>.5?"rgba(255,255,255,.14)":"rgba(0,0,0,.14)",e.beginPath(),e.moveTo(r,s),e.lineTo(r+Math.cos(a)*o,s+Math.sin(a)*o),e.lineTo(r+Math.cos(a+1)*o,s+Math.sin(a+1)*o),e.fill()}});return i?.repeat.set(3,2),i},mf=(i,e)=>{let t=bu(`s${i}${e}`,128,n=>{n.fillStyle=i,n.fillRect(0,0,128,128),n.fillStyle=e;for(let r=-2;r<4;r++)n.beginPath(),n.moveTo(r*64,128),n.lineTo(r*64+32,128),n.lineTo(r*64+160,0),n.lineTo(r*64+128,0),n.fill()});return t&&(t.colorSpace=At),t},bi=null;function ry(){if(bi)return bi;let i=64,e=32,t=new Uint8Array(i*e*4);for(let n=0;n<e;n++)for(let r=0;r<i;r++){let s=n/(e-1)*2-1,o=Math.abs(s-.45)<.16&&r%32>9&&r%32<19?1:0,a=s<0?34+26*(1+s):60+70*s**2,l=(n*i+r)*4;t[l]=o?255:a*.94,t[l+1]=o?250:a*.98,t[l+2]=o?238:a*1.08,t[l+3]=255}return bi=new Li(t,i,e),bi.mapping=Kr,bi.colorSpace=At,bi.magFilter=bi.minFilter=tn,bi.needsUpdate=!0,bi}var sy=.55,tt=(i,e,t,n={})=>new fi({color:i,metalness:e,roughness:t,side:Ut,shadowSide:qt,envMap:ry(),envMapIntensity:sy,...n}),ss=(i,e)=>new rn({color:new Re(i).multiplyScalar(e),toneMapped:!1,side:Ut});function vu(i){return i==="pearl"?{hull:tt(15330804,.25,.25),second:tt(1843757,.5,.3),dark:tt(1317154,.5,.35),steel:tt(12108496,.75,.25),foil:tt(2831426,.6,.3),accent:tt(2780415,.3,.3),glass:tt(461587,.8,.08),lamp:ss(5891327,1.5),engine:ss(5884159,1.5),hazard:tt(2780415,.3,.35)}:i==="machine"?{hull:tt(16777215,.2,.62,{map:Gi(6,5,"#d39a2c",.4)}),second:tt(16777215,.25,.68,{map:Gi(6,5,"#4a4f4c",.4)}),dark:tt(2303271,.3,.7),steel:tt(9080980,.6,.5),foil:tt(6975340,.5,.5),accent:tt(11680290,.1,.6),glass:tt(1446410,.75,.14),lamp:ss(16757575,1.4),engine:ss(16751178,1.3),hazard:tt(16777215,.1,.7,{map:mf("#e8b52a","#1b1d21")})}:{hull:tt(16777215,.08,.55,{map:Gi(8,6,"#e9ebee",.06)}),second:tt(16777215,.08,.7,{map:Gi(8,6,"#59616d",.05)}),dark:tt(2764342,.2,.6),steel:tt(10134189,.6,.4),foil:tt(14723132,.75,.36,{bumpMap:iy(),bumpScale:4}),accent:tt(15231018,.05,.5),glass:tt(792098,.8,.1),lamp:ss(16767392,1.3),engine:ss(9427199,1.2),hazard:tt(16777215,.05,.6,{map:mf("#e8b52a","#1b1d21")})}}var go=class{bits=new Map;stack=[new Ae];at(e,t,n,r=1){let s=new Nt;return s.position.set(...e),t&&s.rotation.set(...t),typeof r=="number"?s.scale.setScalar(r):s.scale.set(...r),s.updateMatrix(),this.stack.push(this.stack[this.stack.length-1].clone().multiply(s.matrix)),n(),this.stack.pop(),this}round(e,t,n=0){for(let r=0;r<e;r++)this.at([0,0,0],[0,n+r/e*gf,0],()=>t(r))}both(e){e(1),this.at([0,0,0],null,()=>e(-1),[-1,1,1])}put(e,t,n=[0,0,0],r=null){this.at(n,r,()=>{let s=e.index?e.toNonIndexed():e,o=this.stack[this.stack.length-1];s.attributes.uv||s.setAttribute("uv",new pt(new Float32Array(s.attributes.position.count*2),2)),s.applyMatrix4(o),o.determinant()<0&&oy(s);let a=this.bits.get(t);a?a.push(s):this.bits.set(t,[s]),s!==e&&e.dispose()})}box(e,t,n,r,s,o=null,a=.06){let l=new Al(e,t,n,1,Math.min(a,e/2.1,t/2.1,n/2.1)),c=l.attributes.uv;if(!r.userData.whole)for(let h=0;h<c.count;h++)c.setXY(h,c.getX(h)*.34,c.getY(h)*.34);this.put(l,r,s,o)}cyl(e,t,n,r,s,o=null,a=28){let l=new kt(e,t,n,a);a<=8&&(l=l.toNonIndexed(),l.computeVertexNormals()),this.put(l,r,s,o)}turn(e,t,n=[0,0,0],r=null,s=40){this.put(new Di(e.map(([o,a])=>new j(o,a)),s),t,n,r)}ball(e,t,n,r=[1,1,1],s=28){this.at(n,null,()=>this.put(new wn(e,s,Math.round(s*.64)),t),r)}ring(e,t,n,r,s=[Math.PI/2,0,0],o=48){this.put(new di(e,t,8,o),n,r,s)}rod(e,t,n,r,s=8){let o=t.clone().sub(e),a=new kt(n,n,o.length(),s),l=e.clone().add(t).multiplyScalar(.5);a.applyQuaternion(new Dt().setFromUnitVectors(lt(0,1,0),o.normalize())),this.put(a,r,[l.x,l.y,l.z])}slab(e,t,n,r=[0,0,0],s=null,o=.04){let a=new On(e.map(([c,h])=>new j(c,h))),l=new $s(a,{depth:t,bevelEnabled:o>0,bevelSize:o,bevelThickness:o,bevelSegments:2});l.translate(0,0,-t/2),this.put(l,n,r,s)}disc(e,t,n,r=null){this.put(new ui(e,28),t,n,r)}bell(e,t,n,r,s=null){this.at(r,s,()=>{this.turn([[e*.35,0],[e*.45,-t*.25],[e*.75,-t*.65],[e,-t],[e*.94,-t],[e*.4,-t*.25]],n.dark,void 0,null,32),this.ring(e*.98,e*.05,n.steel,[0,-t,0],void 0,32),this.ring(e*.62,e*.035,n.steel,[0,-t*.5,0],void 0,32),this.cyl(e*.42,e*.5,t*.3,n.steel,[0,t*.12,0]),this.disc(e*.62,n.engine,[0,-t*.55,0],[Math.PI/2,0,0])})}quad(e,t,n=null){this.at(t,n,()=>{this.box(.2,.2,.2,e.second,[0,0,0]);for(let[r,s,o]of[[0,.17,0],[0,-.17,Math.PI],[.17,0,-Math.PI/2],[-.17,0,Math.PI/2]])this.cyl(.075,.03,.14,e.dark,[r,s,.02],[0,0,o],12)})}dish(e,t,n,r=null){this.at(n,r,()=>{this.turn([[.01,0],[e*.5,e*.1],[e,e*.42]],t.hull,void 0,null,28),this.rod(lt(0,0,0),lt(0,e*.7,0),e*.03,t.steel),this.ball(e*.08,t.accent,[0,e*.7,0],void 0,10),this.rod(lt(0,0,0),lt(0,-e*.7,0),e*.07,t.steel)})}ladder(e,t,n,r,s,o=.24){for(let l of[-1,1])this.rod(lt(l*o,n,t),lt(l*o,s,r),.025,e.steel,6);let a=Math.round((s-n)/.28);for(let l=1;l<a;l++){let c=n+(s-n)*l/a,h=t+(r-t)*l/a;this.rod(lt(-o,c,h),lt(o,c,h),.022,e.steel,6)}}into(e){for(let[t,n]of this.bits){e.add(new Ze(Lt(n),t));for(let r of n)r.dispose()}this.bits.clear()}};function oy(i){for(let e of Object.values(i.attributes)){let t=e.itemSize,n=e.array;for(let r=0;r<n.length;r+=t*3)for(let s=0;s<t;s++){let o=n[r+t+s];n[r+t+s]=n[r+2*t+s],n[r+2*t+s]=o}}}function xf(i,e,t){let{out:n,up:r,foot:s,shape:o}=t,a=t.w*(1+.2*t.sleeves),l=lt(0,r,n),c=lt(0,.16,s);if(o==="blade")i.slab([[n-.1,r+.35],[n+.25,r+.3],[s+.12,.2],[s-.12,.2],[n-.1,r-.45]],a,e.hull,[0,0,0],[0,-Math.PI/2,0]),i.slab([[n+.1,r+.1],[n+.22,r+.08],[s,.5],[s-.06,.5]],a*1.5,e.lamp,[0,0,0],[0,-Math.PI/2,0],.005);else{let u=l.clone().lerp(c,.52);i.rod(l,u,a*1.5,o==="heavy"?e.hull:e.steel,14),i.rod(u,c,a*.85,e.steel,14),i.ring(a*1.55,a*.3,e.accent,[u.x,u.y,u.z],[Math.PI/2+Math.atan2(s-n,r),0,0],20);for(let d of[-1,1])i.rod(lt(d*t.from[0]*.42,t.from[1],t.from[0]*.86),l.clone().lerp(c,.7),a*.6,e.dark)}for(let u=0;u<t.sleeves;u++)i.rod(l.clone().lerp(c,.2+u*.2),l.clone().lerp(c,.3+u*.2),a*2,o==="blade"?e.accent:e.foil,14);let h=Math.min(.36,a*5.2);i.turn([[.01,0],[h*.93,.02],[h,.1],[h*.4,.16],[.01,.2]],o==="blade"?e.second:e.steel,[0,0,s],null,24)}var Rl=Math.PI,yf={basic:{look:"expedition",legs:"truss",build(i,e){let t=[0,Math.PI/8,0];i.cyl(1.55,1.55,.95,e.foil,[0,1.65,0],t,8);for(let r of[2.15,1.15])i.cyl(1.62,1.62,.08,e.second,[0,r,0],t,8);i.round(4,()=>i.ball(.4,e.steel,[0,1.65,1.5],[1,1.1,.7])),i.cyl(1,1.25,1.25,e.hull,[0,2.8,0],t,8),i.cyl(.55,1,.45,e.hull,[0,3.65,0],t,8),i.cyl(.42,.46,.25,e.steel,[0,3.95,0]),i.ring(.42,.04,e.accent,[0,4.08,0]),i.box(1,1.05,.5,e.hull,[0,2.75,1],null,.12),i.box(.62,.78,.08,e.second,[0,2.65,1.26],null,.08),i.ring(.12,.022,e.steel,[0,2.65,1.32],[0,0,0],20);let n=()=>i.both(()=>i.slab([[0,0],[.42,.06],[.3,.42],[.02,.36]],.05,e.glass,[.6,3.05,.93],[-.18,.62,0]));n(),i.at([0,0,0],[0,Rl,0],()=>{n(),i.box(.86,.62,.1,e.steel,[0,2.98,1.03],[-.19,0,0],.06),i.box(.74,.5,.1,e.glass,[0,2.98,1.06],[-.19,0,0],.06)}),i.both(()=>{i.box(.5,.7,.6,e.second,[1.15,2.7,-.3],null,.08),i.quad(e,[1.35,3.25,0],[0,Math.PI/2,0]),i.rod(lt(1.05,3.1,0),lt(1.35,3.25,0),.04,e.steel),i.cyl(.09,.09,.12,e.lamp,[.42,2.12,1.52],[Math.PI/2,0,0],16),i.box(.16,.5,.02,e.accent,[.42,2.75,1.26],null,.01)}),i.dish(.5,e,[-.75,4.05,-.5],[-.6,0,.5]),i.rod(lt(.5,3.7,-.4),lt(.5,4.8,-.4),.018,e.steel),i.bell(.62,.48,e,[0,1.18,0]),i.ladder(e,1.75,.35,1.58,2.1)}},scout:{look:"expedition",legs:"truss",build(i,e){let t=tt(13117470,.2,.42);i.turn([[.5,.95],[.72,1.3],[.78,2],[.7,2.9]],e.hull),i.turn([[.7,2.9],[.6,3.5],[.42,4.1]],t),i.turn([[.42,4.1],[.2,4.6],[.05,4.9]],e.second),i.rod(lt(0,4.85,0),lt(0,5.3,0),.02,e.steel),i.at([0,0,0],[0,Rl,0],()=>{i.ball(.55,e.glass,[0,3.25,.32],[.82,1.35,.85]),i.at([0,3.25,.32],null,()=>i.ring(.75,.03,e.steel,[0,0,.1],[0,0,0],40),[.62,1.02,1]),i.box(.05,1.3,.05,e.steel,[0,3.35,.78],[-.22,0,0],.02)}),i.both(()=>{i.slab([[.5,1.35],[1.45,1.05],[1.45,1.9],[.5,2.75]],.12,e.hull),i.slab([[1,1.35],[1.2,1.28],[1.2,2.12],[1,2.3]],.16,t,[0,0,0],null,.005),i.at([1.5,0,0],null,()=>{i.turn([[.3,1],[.42,1.2],[.45,1.9],[.36,2.55],[.12,2.9],[.01,2.95]],e.second),i.ring(.45,.03,t,[0,1.85,0]),i.ring(.43,.02,e.steel,[0,1.3,0]),i.bell(.4,.5,e,[0,1.05,0]),i.slab([[.35,1.5],[.66,1.45],[.66,1.75],[.35,2.25]],.06,t)})}),i.slab([[.6,1.2],[1.35,.8],[1.35,1.35],[.6,2.8]],.08,t,[0,0,0],[0,Math.PI/2,0]),i.bell(.42,.45,e,[0,.98,0]),i.box(.52,.8,.06,e.second,[0,2.1,.77],null,.08),i.box(.4,.66,.06,e.dark,[0,2.1,.8],null,.06),i.ladder(e,.98,.35,.8,1.7)}},needle:{look:"pearl",legs:"blade",build(i,e){i.turn([[.01,.85],[.9,.95],[1.5,1.4],[1.62,1.9]],e.second,void 0,null,56),i.turn([[1.62,1.9],[1.6,2.25],[1.42,2.7]],e.hull,void 0,null,56),i.turn([[1.42,2.7],[1.39,2.75],[1.2,3.2],[1.16,3.24]],e.glass,void 0,null,56),i.turn([[1.17,3.24],[.8,3.75],[.35,4.05],[.01,4.12]],e.hull,void 0,null,56),i.ring(1.63,.03,e.lamp,[0,1.9,0],void 0,72),i.ring(1.42,.015,e.lamp,[0,2.7,0],void 0,72);for(let t of[1,2,3])i.at([0,0,0],[0,t*Math.PI/2,0],()=>i.slab([[1.1,1.3],[1.95,1.5],[1.85,2.2],[1.3,3],[1.05,3]],.1,e.hull,[0,0,0],[0,-Math.PI/2,0]));i.box(.8,1.15,.1,e.steel,[0,2.2,1.56],[-.1,0,0],.2),i.box(.7,1.05,.1,e.second,[0,2.2,1.59],[-.1,0,0],.2),i.turn([[.4,1],[.62,.55],[.58,.55],[.3,.95]],e.dark),i.ring(.6,.035,e.engine,[0,.56,0]),i.disc(.45,e.engine,[0,.75,0],[Math.PI/2,0,0]),i.ladder(e,1.78,.35,1.62,1.6)}},crew:{look:"expedition",legs:"truss",build(i,e){let t=tt(3108792,.15,.42);i.turn([[.01,1.15],[1.6,1.2],[2.3,1.6],[2.42,2]],e.dark,void 0,null,48),i.turn([[2.42,2],[2.4,2.5],[2.2,3.1]],e.hull,void 0,null,48),i.turn([[2.2,3.1],[2.18,3.15],[1.98,3.7],[1.96,3.74]],t,void 0,null,48),i.turn([[1.96,3.74],[1.55,4.55],[1,5.05]],e.hull,void 0,null,48),i.cyl(.85,1,.35,e.steel,[0,5.2,0]),i.ring(.85,.07,e.accent,[0,5.38,0]),i.cyl(.7,.7,.05,e.dark,[0,5.38,0]),i.round(12,n=>{n&&(i.box(.62,.42,.1,e.glass,[0,3.42,2.1],[-.34,0,0],.14),i.box(.72,.52,.06,e.steel,[0,3.42,2.07],[-.34,0,0],.16),i.box(.3,.05,.02,e.lamp,[0,3.3,2.2],[-.34,0,0],.01))}),i.box(1.15,1.5,.5,e.hull,[0,2.6,2.2],[-.06,0,0],.18),i.box(.8,1.15,.1,t,[0,2.55,2.46],[-.06,0,0],.14),i.ball(.15,e.glass,[0,2.85,2.5]),i.round(4,()=>{i.box(.9,1.5,.75,e.hull,[0,2.25,2.35],[.1,0,0],.22),i.box(.5,.12,.08,e.accent,[0,2.75,2.75],[.1,0,0],.03),i.both(()=>i.bell(.24,.35,e,[.22,1.5,2.38],[.12,0,0]))},Math.PI/4),i.dish(.42,e,[1,5,-.7],[-.5,0,-.6]),i.ladder(e,2.72,.35,2.5,1.85,.3)}},bulldog:{look:"machine",legs:"heavy",build(i,e){i.box(2.7,.9,2.7,e.second,[0,1.65,0],null,.25),i.box(2.8,.18,2.8,e.hazard,[0,2.12,0],null,.08),i.box(1.9,1.35,1.8,e.hull,[0,2.85,0],null,.28),i.box(1.5,.35,1.4,e.second,[0,3.65,0],null,.12),i.at([0,0,0],[0,Rl,0],()=>{i.box(1.35,.5,.2,e.glass,[0,3.15,.88],[-.12,0,0],.06);for(let t of[-.45,0,.45])i.box(.06,.62,.1,e.dark,[t,3.15,1],[-.12,0,0],.02)}),i.box(.8,1,.1,e.dark,[0,2.78,.92],null,.05),i.box(.6,.12,.08,e.hazard,[0,3.36,.94],null,.02),i.both(()=>{i.cyl(.36,.36,1.5,e.foil,[1.25,2.75,-.2]);for(let t of[3.2,2.3])i.ring(.37,.04,e.accent,[1.25,t,-.2]);i.rod(lt(.95,2.2,1.35),lt(.95,3.85,.85),.05,e.steel),i.rod(lt(.95,3.85,.85),lt(.95,3.85,-.85),.05,e.steel),i.rod(lt(.95,3.85,-.85),lt(.95,2.2,-1.35),.05,e.steel);for(let t of[1,-1])i.box(.34,.26,.2,e.dark,[.6,3.95,t*.8]),i.box(.26,.18,.05,e.lamp,[.6,3.95,t*.91],null,.02);i.cyl(.09,.11,.8,e.dark,[.55,4,0],null,14)});for(let t of[1,-1])i.rod(lt(-.95,3.85,t*.85),lt(.95,3.85,t*.85),.05,e.steel);i.bell(.6,.65,e,[0,1.15,0]),i.round(4,()=>i.box(.55,.7,.55,e.hull,[0,1.7,1.85],null,.1),Math.PI/4),i.ladder(e,1.72,.35,1.45,2.1)}},hauler:{look:"expedition",legs:"heavy",build(i,e){let t=tt(16777215,.2,.62,{map:Gi(6,5,"#d39a2c",.4)}),n=["#b5442c","#2f6f8a"].map(r=>tt(16777215,.12,.62,{map:Gi(10,1,r,.3)}));i.at([0,0,0],null,()=>{for(let r of[2.05,5])for(let s of[-1,1])i.box(.28,.28,6.2,t,[s*1.35,r,0],null,.04),i.box(6.2,.28,.28,t,[0,r,s*1.35],null,.04),i.box(.2,.2,6.2,e.second,[s*2.9,r,0],null,.03),i.box(6.2,.2,.2,e.second,[0,r,s*2.9],null,.03);for(let r of[-1,1])for(let s of[-1,1]){i.box(.2,3,.2,e.second,[r*2.95,3.5,s*2.95],null,.03),i.box(2.3,2.45,2.3,n[r*s>0?0:1],[r*1.62,3.52,s*1.62],null,.06);for(let o of[2.6,4.45])i.box(2.4,.12,2.4,e.dark,[r*1.62,o,s*1.62],null,.03);i.at([r*3.25,0,s*3.25],null,()=>{i.turn([[.45,1.3],[.62,1.5],[.62,2.6],[.4,3],[.01,3.05]],e.hull,void 0,null,28),i.ring(.63,.05,e.accent,[0,2.2,0],void 0,28),i.bell(.58,.55,e,[0,1.35,0])})}i.cyl(.55,.55,3.4,e.foil,[0,3.6,0]),i.at([0,5.95,-1.5],[0,Rl,0],()=>{i.box(2,1.45,2,e.hull,[0,0,-.1],null,.25),i.box(1.75,.95,.5,e.glass,[0,.12,.82],[-.25,0,0],.12),i.box(1.5,.5,.5,e.glass,[0,-.5,.78],[.5,0,0],.1);for(let r of[-.45,.45])i.box(.07,1.05,.06,e.steel,[r,.12,1.08],[-.25,0,0],.02);i.both(()=>{i.box(.1,.7,1,e.glass,[1,.1,.1],null,.04),i.box(.45,.28,.25,e.dark,[.6,.88,.7]),i.box(.36,.2,.05,e.lamp,[.6,.88,.84],null,.02)}),i.box(.9,1.15,.1,e.second,[0,-.05,-1.12],null,.08),i.cyl(.1,.12,.2,e.accent,[0,.85,-.5]),i.rod(lt(-.7,.6,-.7),lt(-.7,2,-.7),.02,e.steel)});for(let r of[1,-1])i.box(6.3,.16,.3,e.hazard,[0,5,r*3.05],null,.03)},[.78,.95,.78]),i.ladder(e,2.72,.35,2.5,4.85,.3)}}};var ct={planet:{size:4e3,spacing:2,edgeMargin:150,padSpacing:400,padBlend:14,plainEase:100,nearbyRadius:150},geology:{cell:4,depth:500,basementOreBand:30,tile:64,weathered:6,faultDamage:8,veinHalfWidth:2.5,aureole:12,skarn:12,gasColumn:8,gasFaultClearance:16,gasIntrusionClearance:40,highPressureDepth:150,brineDepth:200,tonnesPerGrade:11.5,maxTiles:32},detail:{repose:35,reposeNoise:2,cliff:45,minDrop:8,talusReach:.4,toeWindow:64,reliefAllowance:16,slipFace:32},landing:{maxDown:3.5,maxSide:2.5,maxTilt:14,maxSlope:22,hardDown:6.5,hardSide:4.5,hardTilt:25},flight:{step:.016666666666666666,reach:.3,wall:.9,spool:.3,maxTilt:1.05,sway:{lag:.4,back:2.6,still:.3},steady:1.6,wind:.22,auto:{slope:10,search:60,look:80,over:1.5,clear:30,fall:45,across:[32,15],touch:1.2,brake:.55},lights:{color:15922943,off:5857387,dark:.05,bright:.08,penumbra:.45,decay:.35,reach:160,standing:40,down:{angle:.95,intensity:16},ahead:{angle:.5,intensity:26}},drag:.02,descentSeconds:80,upCare:1.25,tripShare:.6,leaveSpare:1.3,landSpare:1.6,start:{up:600,aside:500,down:6,side:8},edge:150,mark:3,settle:.7,kits:2,mend:[20,60],mendReach:1.7,relief:1200,podOut:[35,95],podReach:3,next:30,chase:{back:15,up:5,look:2.2,min:1.2},wreckReach:4},fuelMaker:{tankKg:400,kWhPerKg:.25,reach:15,kgPerS:4},launcher:{podKg:1e4,kWhPerT:1,idle:20,up:1.5,sky:120},away:{most:28800,step:.05,window:60,quiet:600,msAir:5,msGround:9},voyage:{dry:700,fuel:700,hold:4e5,push:14,exhaust:22,side:6e-4,retro:.0025,flipDone:.035,turn:[.36,.5],turnEase:2.2,orbit:1.55,warps:[1,4,16],warpOut:12,step:.25,ahead:1500,lookEvery:.15,arrive:[9,7],tug:1200,saveEvery:5,saveOrbit:30,sunLift:.21,cruise:[1.6,.7],saveShare:.5,onCourse:.05,guard:{floor:1.25,turning:10},danger:120,reserve:[3.1,3.9],reservePerKm:.0035,reserveMost:[10,7],stepSeen:.1},loadingPort:{offset:2.8,size:[.8,1.2,.8],reach:2.5,close:4,screen:{size:[.86,.573],at:[.33,1.5],tilt:.45,near:6,far:120,sharp:1.6,margin:1.1}},escape:{altitude:600,minClimb:20},onFoot:{height:1.8,radius:.35,eye:1.65,walk:4,run:7,accel:12,airControl:.3,jumpSpeed:3,stepUp:.55,stepDown:.55,jetHold:.3,jetExtra:5,jetSeconds:3,jetRecharge:4,windShare:.25,unstickMax:3,look:.0022,pitchMax:1.5,shoulder:{back:2.6,right:.6,up:.25,near:.3,step:.1,gap:.2},laserHand:{up:1.25,right:.3,forward:.3},eyeEase:.1,roofCheck:.25,gust:[.7,.23],blastLift:1.5,fullNoteEvery:3,hudEvery:.1,bodyBeacon:25,chest:1,roofRay:{min:4,above:2,step:.5},unstickNear:3,stepEaseMin:.1,breath:{minGain:.3,maxGain:1,slowPeriod:3,fastPeriod:1,volume:.35,inhale:.35,exhale:.45},boardDistance:5,bodyReach:2,spawnDistance:3,o2Seconds:600,o2Warn:[.2,.1],suffocateSeconds:30,crew:2,chargeReach:15,blastPush:4,blastPushRange:2,saveEvery:2,messageSeconds:4,messageMax:4,vignette:{clearFrom:.6,clearTo:.2,dimBelow:.1,dimMax:.3},lowOxygen:.2},helmet:{glass:[{a:.487,b:.478,n:5.2,y:.482},{a:.535,b:.54,n:4.2,y:.49},{a:.565,b:.57,n:4.6,y:.5}],breath:{calm:4.2,work:1.8,gain:[.07,.24]},effort:{walk:.12,run:.75,jet:.35,dig:.45,load:.2,hurt:.2,thin:.6,up:6,down:11},fog:{calm:.4,work:.5,cold:.12,feed:1.9,dry:1.1,dryCold:1.8},cold:{from:-20,to:-120,sun:[70,12]},frost:{grow:75,melt:14},dust:{block:.012,reach:7,storm:.02,wash:.05,inside:1.5},wipe:{at:.4,gap:60,glass:.33,raise:.55,stroke:.8,leaves:.45,smudge:.5},glare:{ease:.25,reach:9e3,step:20,every:.12},sway:{turn:.045,most:14,back:7}},scan:{radius:60,pulseSeconds:1.3,revealSeconds:15,cooldown:3},terrain:{loadRadius:120,unloadRadius:160,updateDistance:6,horizonSize:1200,horizonStep:8,horizonSnap:24,horizonHole:72},dock:{duration:7.5},save:{intervalSeconds:30},ui:{toastCooldown:2.5},voxel:{chunk:32,surfaceRamp:2,roughness:.5,fracturedRoughness:.8,wallBias:.6,blendReach:1.5,wallMaxEat:1.1,wallMinEat:.2,coreRough:.4,coreRamp:.5,wallWave:.45,wallWaveScale:.09,roughScale:.55,oreScale:.7,oreBase:.25,orePerGrade:.04,oreSoft:.15,buildRadius:100,undergroundRadius:64,dropRadius:130,dugRadius:300,dugKeepMargin:30,caveDepth:1.5,seamSkirt:3,seamSkirtTop:.3,holeWindow:32,holeInset:.5,tileDepthOffset:1,retryMs:2e3,watchMs:1e3,roofCheck:.1,workerTimeoutMs:8e3,workerInitTimeoutMs:6e4,remeshMs:5,sampleCache:128,editMarker:18,saveMaxWaitMs:5e3,idbOpenTimeoutMs:4e3,saveDelayMs:600,raymarchStep:.25,rockWarp:1.5,rockWarpScale:.07142857142857142,lookCache:2e5},tools:{tiers:5,charge:{reach:60},borer:{reach:60,maxDepth:500,retries:16}},blockDig:{reach:7,breakTime:[0,.3,.8,1.5,2.5,4],tierDamage:[0,100,142.85714285714286,204.08163265306126,291.54518950437324,416.4931278633904],fracturedSpeedup:.7,crackStages:5,chargeFuse:2,chargeMin:2,chargeMax:4,chargeDropShare:.5,blastFlash:.15,blastFlashIntensity:600,runningReport:.1,blastRing:.4,borerSize:3,vehicleSize:4,vehicleAhead:3,dropLife:300,maxDrops:1024,dropSize:.25,dropPop:1.5,dropSpin:.8,pickupRadius:2,dropAimRadius:.35,dropOutline:{scale:1.15,colour:16770688},oreDropScale:.7,pickupTime:.2,faceStep:.25,cameraRadius:.4},carvedLook:{glintScale:9,glintSize:.008,glintDensity:.4,edgeWidth:.03,edgeDark:.35},gear:{loadFree:.6,loadAtLimit:.5,overLimitWalk:.3,reach:7,muleReach:8,muleKg:1e4,muleFollow:4,muleRimWait:.5,muleSpeed:4.5,muleSpeedLoaded:2.25,muleStep:.5,muleSlope:45,muleStuck:10,muleUphillMin:.4,muleLength:2,muleWidth:1.4,muleHeight:1.3,muleShape:{body:.65,rim:.94,bedZ:.2,bedL:1.5,bedW:1.3,wall:.2,ride:.05},muleNudge:1,muleBody:[.65,1.2],muleTurns:[20,40,60,90],muleBackOff:[135,180],muleFall:3,muleGain:.25,muleFlip:4,muleRetry:.25,muleCell:.2,muleGrid:.1,muleDown:3,muleKeep:135,muleUnstickMax:3,muleEscape:6,muleEscapeRing:.5,muleEscapeArc:1,muleEscapeRingMin:8,muleEscapeTime:5,muleEscapeSamples:300,muleEscapeBudget:25,muleCallBudget:1500,muleMsBudget:2.5,muleCatchUp:.25,muleUnload:10,muleStart:3,muleBoxes:12,mulePathCell:.5,mulePathRange:40,mulePathUphill:2,mulePathClimbCost:4,mulePathMoved:2,mulePathBlocked:2,mulePathEvery:5,mulePathNear:3,mulePathReach:.5,mulePathAlign:.1,mulePathExpand:500,mulePathMs:.5,mulePathAvoid:1.5,mulePathRefused:8,mulePathEdge:1,mulePathAbove:4,mulePathBelow:12,muleClimbMax:1.05,muleClimbUp:3,muleClimbDown:2.5,muleClimbPitch:30,muleClimbArms:.25,muleClimbTip:.7,muleClimbAlongArms:.25,muleClimbAlongTip:.5,muleClimbMargin:.3,muleClimbEase:.4,muleTurnRate:45,muleTurnRateLoaded:25,muleTurnPivot:45,muleTurnFull:30,muleCurveSlow:.5,muleAccel:1,muleAccelLoaded:2,muleReverse:3,muleReverseHold:.5,muleReverseSpeed:.5,muleGauge:1.06,muleBackUp:1,muleBackUps:3,muleSteerHold:1,muleArmLength:.85,muleArmPivot:.19,muleArmFold:14,muleArmPress:-15,muleJets:{tiers:[{across:5,up:3,down:6},{across:10,up:5.5,down:10},{across:15,up:8,down:15}],cooldown:60,grid:1,min:2,keep:2.5,slack:.5,flat:.3,landSlope:25,over:1,step:.5,time:1,perM:.08,spots:80,perStep:12,waitAuto:10,latchClose:2,latchMove:5,retry:10,flameIn:.15,margin:.3,lookMs:2.5,lookCalls:3e3},packLines:6,holdKg:4e4,setDown:{gap:.6,ahead:.8,lift:.5,aimUp:.1,clear:.3,landerClear:2.4,reach:6},heap:{density:1500,slope:.55,radius:[.35,2.4],join:2.6,level:2.5,firm:.75,reach:1.6,look:4,out:3,ring:2.5,turns:[0,.5,-.5,1,-1,1.5,-1.5],ahead:.7,rocks:[4,70],perRock:260,drawn:420,falling:24,fallSeconds:.55,apart:.05},packSeconds:300,packKWh:.5,swapSeconds:2,chargeSeconds:60,reserveKWh:50,solarKW:2,batteryWarn:.2},equip:{bare:{stepUp:.45,speed:.9},start:{charges:5,lockerPacks:2,lockerCharges:10},bodyKg:80,bodyAim:.8,figureTurn:.01,iconPx:128,figurePx:[310,590],lamp:{color:16773853,intensity:10,angle:.42,penumbra:.5,decay:.2},surveyEvery:.25},figure:{stride:1.5,runStride:2.4,legSwing:.5,runLegSwing:.9,knee:1,armSwing:.45,breathe:.015,breathePeriod:3.2,jumpTuck:.5,jetLegs:.2,flame:.35,runLean:.12,fireArm:1.3,holdUpper:.45,holdFore:.85,restArm:.14,restFore:.15,deadArms:.6,lieLift:.3,fpSway:.012,fpBob:.008,fpElbow:[.3,-.42,-.28],fpHand:[.24,-.24,-.55],fpDepth:.01},cockpit:{fade:.35,yaw:110,pitchDown:60,pitchUp:40,focusEase:.25,screenHz:4,basePages:[10,6],screenPx:[512,320],o2Refills:20,o2Warn:.25,refusedFlash:.8,seat:[0,3.2,.15]},base:{range:150,reach:12,turnStep:15,legMin:.2,legMax:1.6,groundDepth:6,probe:1,probeFloor:.05,probeFine:.5,landerClear:5,landerFoot:2.4,unfold:1,cycle:2,solar:{mast:.2,panelLow:2,panelHigh:3.2},solarRow:{snap:3,step:.7,tol:.001,cableLift:.03,maxCables:256},protect:{margin:.5,below:2,above:1},timeScale:48,breathKgPerDay:.84,o2PerWaterKg:.889,splitKWhPerKg:5.5,meltKWhPerKg:.25,waterMaxKg:2e3,oxygenMaxKg:200,tick:1,screenPx:[512,320],ghostOpacity:.4,ghostOk:6160271,ghostBad:16734794,aimGlow:4191487,aimMove:.02,aimTurn:.25,recheck:.1,builder:{size:[2,1.6,1.4],reach:3,fromLander:6,search:2,maxSlope:20,landerReach:30,queueMax:99,queueShown:20},hatch:{size:[1,2,1],reach:2,out:1.5,screenSize:[.5,.32],fitProbes:[.2,.9,1.6]},room:{maxCells:1500,leakSteps:24,sky:40,searchMax:4e4,o2PerM3:.3,fillM3PerS:4,near:24,leakShow:20,refillReach:2},leak:{color:16726832,low:.25,high:.9,hz:1.5,bar:.05},arm:{reach:5,reachSeconds:1,gripSeconds:.3,swingSeconds:1.2,foldSeconds:1,linger:1.5,nearReach:.5,scanEvery:.25,link:2.8,shoulder:1.2,lift:.4,rise:.2,clearance:.15,over:.35,rest:[0,.6],below:1.5,iceHopper:4,post:{builder:[1.3,-.4],extractor:[1.55,-.95],storage:[1.15,-.55],port:[.9,-.6],enricher:[1.25,-.6]},postWidth:.3,into:{builder:[-.45,1.85,-.2],extractor:[0,2.65,0],storage:[0,2.75,0],port:[0,1.3,0],enricher:[0,2.75,0]},solid:{upper:.12,fore:.1,claw:.2,clawDrop:.3,maxPush:.3,skin:.01}},storage:{kg:1e4,fullBelowKg:1500,closeReach:4,spotStep:.5,spotSide:1,spotMargin:.5}},yard:{tray:9,waitLayer:5,rise:4,slew:1.1,grip:.4,clear:2.2,rest:2.6,shoulder:3,link:4.2,mastLeast:6.5,mastGrows:1,binKg:1e5,jam:4,defer:15,scanEvery:.25,foldWind:.7,crane:{high:12,top:19,sections:12,bridge:6,trolley:4,hoist:4,look:3,snap:4}},belts:{speed:1,height:.2,ride:.1,putWait:3,maxFloor:.8,maxStep:1.2,upKit:30,forkKit:10,forkLook:.25,forkStuck:30,upRise:.6,fReach:4,fWithin:6,hopTime:.5,hopArc:.8},lift:{speed:2,maxHeight:40,cageHeight:2.2,callReach:2.5,floor:.08,deck:.02,post:.07,ride:.05,stopReach:1.2,rest:.02,screenHeight:1.55,button:1.1,bigPower:5,muleBoard:2,muleBoardRise:1,muleOff:.3,homeAfter:20,tower:{height:5,clear:2.5,socket:4.5,beam:.06,legOut:.1,head:.3,headDepth:.4}},screens:{hz:2,near:12,reach:3},light:{dayFall:.08333333333333333,window:{x:128,y:64,z:128,below:48},recentre:{side:16,up:8},lampColor:16767392,lampReach:6,normalOffset:.5},reactor:{fuelKWhPerKg:2400,tank:{smr:30,bigreactor:100},startFuel:5,coldC:20,workC:320,scramC:450,restartC:300,ease:.05,covered:.25,sky:30,skyEvery:2,keepFuel:1},enricher:{fuelPerT:2,kWhPerKg:50,trayKg:50,oreHopper:4,arrivesAt:10},power:{wireReach:10,area:5,batteryKWh:20,batteryKW:5,lampKW:.1,liftKW:3,poleHeight:1.9,mastOut:.25,mastHeight:1.8,poleLampLight:1.6,poleWidth:.12,maxWires:256,wireSegments:12,wireSag:.04,model:{crossbar:.6,insulator:[.045,.1],plate:[.24,.04],arm:.05,lampBox:[.32,.1],lampGlass:.24,lampPost:.08,lampHead:[.3,.16],mast:.06,socket:.12,batteryBox:.95},colours:{pole:8225932,insulator:14209728,wire:8011808,glassLit:16773056,glassDark:3422013,housing:4870232,battery:3884628,batteryLight:6160271,copper:12088115}},sky:{suns:[.6,.9],day:[7200,18e3],landHour:[7.5,9.5],latitude:.7,sunRadius:[.0035,.0065],sunDec:.25,sunDrift:[.08,12],companion:[.15,.7],parentRadius:[.09,.26],moonRadius:[.004,.035],moonPeriod:[.5,6],moonTilt:.12,nodeDays:[10,40],nightK:2,nightMax:.03,starlight:.0012,horizonFade:.08,nightAir:.012,nightSky:10134712,nightGround:3159100,eclipseDark:.9,red:.75,redBelow:.3,twilight:.25},weather:{blend:180,states:{clear:{weight:5,mins:[15,45],wind:.15,see:0,loss:0,murk:0,dust:0,rain:0,settle:.04},breezy:{weight:4,mins:[10,30],wind:.45,see:0,loss:0,murk:.05,dust:.12,rain:0,settle:.1},devils:{weight:2.2,mins:[8,20],wind:.4,see:0,loss:0,murk:.05,dust:.1,rain:0,settle:.08},duststorm:{weight:.8,mins:[20,60],wind:1,see:40,loss:.7,murk:1,dust:1,rain:0,settle:1},hazy:{weight:5,mins:[15,45],wind:.3,see:0,loss:.2,murk:.1,dust:0,rain:0,settle:0},fog:{weight:2,mins:[10,25],wind:.12,see:90,loss:.35,murk:.9,dust:0,rain:0,settle:0},rain:{weight:2,mins:[10,30],wind:.6,see:180,loss:.5,murk:.7,dust:0,rain:.5,settle:0},rainstorm:{weight:.8,mins:[8,25],wind:1,see:60,loss:.6,murk:1,dust:0,rain:1,settle:0}},seeAt:1.73,colours:{dust:11563068,fog:7031350,rain:3351581},dustFull:2400,dustLoss:.6,dustWipe:.05,dustWarn:.3,wipeReach:3.5,muleHead:.35,muleHold:[2.1,1.7],muleTip:1.05,muleTipFor:1.2,muleRighted:20,rightReach:3.2,devils:{cell:170,every:80,chance:.45,speed:3.2,wander:14,radius:5,push:7,clean:.5,range:260,max:4},view:{dust:2600,dustBox:[44,22,44],rain:2400,rainBox:[30,18,30],devil:900,devilHeight:26,sand:15121804,speed:6.5,fall:11,streak:.045,settle:.4,shelter:.6},forecast:{soon:600,page:14400,timing:.25,strength:.125,wild:.02}},space:{solar:{every:7200,chance:.5,mins:[6,14],ramp:60,power:.15},meteors:{every:9e3,chance:.45,mins:[5,12],ramp:45,streak:1.6,strike:75,range:[80,240],clear:60,size:[2,4],falls:1.2},dose:{full:240,fade:7200,most:1.15,sicken:420},geyser:{every:[240,600],blow:40,ramp:4,range:400,drops:2,dropRange:120,dropMost:12,frost:14,high:30,melt:420},bury:{full:900,sink:.5,colour:14457442}},decor:{gen:4,square:20,cell:5,minSize:.3,split:.6,sizeExp:2.6,cap:.6,padClear:5,more:{moon:{plain:12,rim:15,talus:12,scree:12,lava:1,chaos:1},storm:{plain:3,rim:1,talus:8,scree:8,lava:1,chaos:1},giant:{plain:3,rim:1,talus:8,scree:8,lava:10,chaos:1},ice:{plain:30,rim:25,talus:20,scree:20,lava:1,chaos:30},asteroid:{plain:3,rim:1,talus:1,scree:1,lava:1,chaos:1}},boulders:{moon:50,storm:14,giant:14,ice:50,asteroid:60,rough:3,exp:1.8,bury:[.05,.25]},rate:{meteorite:1,meteoriteAsteroid:3,geode:.6,glass:3,glassRim:60,iceBoulder:15,iceBoulderMoon:30,stainedIce:2,stainedChaos:40,pillarSlope:6,pillar:1.5,basalt:3,basaltCovered:1,vent:.3,spikes:.1},step:.25,knee:.6,crush:1,shrink:[.9,.95],game:{player:48,mule:44,ms:3,keep:400,index:4},rings:{near:48,mid:150,midMin:.6,farMin:1.5},roll:{skin:.05,downhill:.714,resist:.3,stop:.05,top:8,far:1500,time:240,max:24,mesh:8,step:.05,rise:.3,ahead:1,glance:[1.5,60,.5],lip:.3},reach:7,search:2.5,metalNear:400,hintRange:600,smallOre:.02,maxBlocks:8,vent:{kgPerH:8,snap:4,puffRange:300,puffMax:16,puff:[3,8],recheck:10,regrow:1800,retry:3,clear:4},wreck:{near:[150,400],extra:2},look:{area:60,wobble:8,detail:[1,3]},mountain:{steep:25,steepest:50,thick:[.75,.5],probe:6,crest:.8,foot:15,crag:10,craggy:1.5,fallen:6,perch:1.5,perchBury:[0,.05],talusBury:[.05,.15],cliffFoot:15}},laserBeam:{segments:48,sides:6,amplitude:.09,upShare:.6,sideWaves:14,upWaves:11,sideSpeed:9,upSpeed:7,coreRadius:.009,haloRadius:.035,coreColor:16774368,haloColor:16738858,haloOpacity:.35,spotRadius:.09,spotColor:16769720,lightColor:16751194,light:2.5,flicker:1.5,lightRange:3,lightBack:.15,sparks:40,sparkSize:.04,sparkLife:[.4,.9],sparkBack:1.2,sparkSpread:1.6,sparkUp:1.8,sparkHeat:.3,muzzle:[.26,-.21,-.77]},market:{begin:1e3,daySeconds:300,monthDays:21,swing:[.5,2],dayWobble:.02,depth:[900,400,100],recover:7200},office:{fuel:.45,tank:19,keepTanks:3,startTanks:3,legMend:.05,tradeIn:.5,packOff:.1,leastFuel:280,play:{loads:3,loadMinutes:12,tanksPerLoad:.6,mix:[.7,.25,.05],stationMinutes:4,keep:.5}},laws:{turn:3600,lasts:[4,9],most:4,resident:2,citizen:4,taxes:[10,15,20,25,30],cap:.7,support:1.3,limit:[60,20,4],licence:[2e3,2e3,6e3],away:.6,watch:.25,fine:.5,leastFine:200,dutyFine:1500,logRead:.5},stationLife:{rent:.02,basket:40,foodLoad:1.1,foodAir:.85,turn:5400,wants:[8,4,1],pays:1.35,trip:60,school:[8,15],shows:[18,23],ticket:10,showFor:7200,bath:15,bathFor:3600,bathMends:.25,friend:5},contracts:{needs:[0,0,0,1,2,3,4,5],parts:[2,4,7,11,16],giveUp:2,turn:3600,busy:3,most:3,time:7200,perKm:6,perStar:1800,over:1.3333333333333333,fee:[60,120,250,500,1e3,2e3],rescue:[250,400,700,1300,2300,4e3],loads:[[1,1,1,2,2,3],[0,0,1,1,2,2],[0,0,0,0,1,1]],made:[1,1,1,2,2,3],perLoad:14400,short:.01,wreck:[300,600,1200,2500,5e3,9e3],solar:[1,3,5,8,12,16],battery:[1,1,2,3,4,6],pad:[6,8,10,12,14,16],lamps:[4,4,6,8,8,12],thing:.17,from:[90,220],field:20,padRound:25,level:.25,minerNear:3,minerAboard:7,minerGap:2.5,minerRun:7}};function Cl(i,e){for(let[t,n,r,s]of i.body)if(e>=t&&e<=n)return r+(s-r)*(e-t)/(n-t)}var Vi=Math.SQRT1_2,_u=(i,[e,t,n])=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([r,s])=>[r*i*Vi,s*i*Vi,e,t,n]),ln={basic:{name:"Pioneer",about:"Does a bit of everything",price:2e3,rent:70,partPrice:1,seats:1,mass:56e3,holdKg:ct.gear.holdKg,engine:{min:5,perG:2.4},tank:1,legs:1,steady:!1,tiltRate:.7,turnRate:.9,turnEase:.12,footOut:2,height:4.2,habit:{line:"",up:ct.flight.spool,down:ct.flight.spool},shape:{body:[[.7,1.15,.6,.4],[1.15,2.2,1.6,1.6],[2.2,3.45,1.25,1],[3.45,4.2,1,.4]],pods:[],leg:[1.45,1.95,.075],brace:[1.4,1.35],pipe:[1.5,1.6],flame:[.7,1]}},scout:{name:"Scout",about:"Quick, and goes far on a tank",price:3300,rent:120,partPrice:.8,seats:1,mass:18e3,holdKg:1e4,engine:{min:8,perG:3.4},tank:2,legs:1,steady:!1,tiltRate:1,turnRate:1.3,turnEase:.09,footOut:1.7,height:4.9,habit:{line:"Goes on leaning until you lean her back",up:.15,down:.15,keeps:.45},shape:{body:[[.5,.95,.42,.3],[.95,2,.6,.78],[2,2.9,.78,.7],[2.9,4.1,.7,.42],[4.1,4.9,.42,.05]],pods:[[1.5,0,.55,2.9,.43],[-1.5,0,.55,2.9,.43]],leg:[.68,1.5,.05],brace:[.6,.95],pipe:[1.85,1.6],flame:[.5,.55],bells:[[0,0],[1.5,0],[-1.5,0]],round:!0}},needle:{name:"Needle",about:"Climbs hardest with a light load",price:4200,rent:150,partPrice:1.1,seats:1,mass:24e3,holdKg:2e4,engine:{min:9,perG:3.9},tank:1.5,legs:1,steady:!1,tiltRate:.8,turnRate:1.1,turnEase:.1,footOut:2.2,height:4.12,habit:{line:"Her engine wakes slowly and burns on after you let go",up:.9,down:1.6},shape:{body:[[.55,.95,.6,.4],[.95,1.4,.9,1.5],[1.4,2.25,1.5,1.6],[2.25,3.2,1.6,1.2],[3.2,3.75,1.2,.8],[3.75,4.12,.8,.05]],pods:[],leg:[1.35,1.7,.09],brace:[1.3,1.3],pipe:[1.55,1.6],flame:[.55,.95],round:!0}},crew:{name:"Crew ship",about:"Four seats: a crash does not kill everyone",price:5300,rent:190,partPrice:1.3,seats:4,mass:62e3,holdKg:3e4,engine:{min:5,perG:2.3},tank:1.15,legs:1.1,steady:!1,tiltRate:.6,turnRate:.75,turnEase:.15,footOut:2.9,height:5.45,habit:{line:"Rights herself, and never leans far",up:.4,down:.4,rights:1.8,most:.3},shape:{body:[[1.05,1.6,1.6,2.3],[1.6,2.5,2.3,2.4],[2.5,3.7,2.4,1.98],[3.7,5.05,1.96,1],[5.05,5.45,.95,.85]],pods:[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,e])=>[i*2.35*Vi,e*2.35*Vi,1.5,3,.45]),leg:[2.2,1.75,.1],brace:[1.8,1.4],pipe:[2.2,1.65],flame:[1.05,.55],bells:[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,e])=>[i*2.4*Vi,e*2.4*Vi]),round:!0}},bulldog:{name:"Bulldog",about:"Bad ground: her legs take twice the landing",price:6500,rent:230,partPrice:1.6,seats:1,mass:84e3,holdKg:6e4,engine:{min:7,perG:3.8},tank:1.1,legs:2,steady:!1,tiltRate:.42,turnRate:.55,turnEase:.26,footOut:2.6,height:4.4,habit:{line:"All push or none, and slow to lean",up:.03,down:.03},shape:{body:[[.5,1.2,.6,.4],[1.2,2.2,1.6,1.6],[2.2,3.5,1.15,1.15],[3.5,4.4,1,.75]],pods:[..._u(1.85,[1.35,2.05,.36]),[1.25,-.2,2,3.5,.36],[-1.25,-.2,2,3.5,.36]],leg:[1.9,1.8,.13],brace:[1.6,1.3],pipe:[1.45,1.6],flame:[.5,1.2],round:!0}},hauler:{name:"Hauler",about:"Three times the load. Slow to turn and to stop",price:8e3,rent:280,partPrice:2,seats:1,mass:11e4,holdKg:12e4,engine:{min:6,perG:2.95},tank:1,legs:1.1,steady:!1,tiltRate:.42,turnRate:.5,turnEase:.3,footOut:3.9,height:6.4,habit:{line:"Her load swings and pulls her, the more the fuller she is",up:.4,down:.3,sway:2.2},shape:{body:[[.75,1.9,.5,.5],[1.9,2.3,2,2],[2.3,4.6,1.7,1.7],[4.6,4.95,2,2],[4.95,6.4,.95,.8]],pods:[..._u(1.8,[2.3,4.6,.95]),..._u(3.58,[.75,2.9,.46]),[0,-1.1,4.95,6.3,.85]],leg:[3.4,1.85,.12],brace:[3,1.9],pipe:[2,2],flame:[.75,.75],bells:[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,e])=>[i*3.58*Vi,e*3.58*Vi]),round:!0}}},xo=Object.keys(ln);var vi={up:.72,round:1.18},_r={standard:{name:"Mothership",about:"The one you began with",price:4e4,rent:290,size:1,hold:ct.voyage.hold,tank:ct.voyage.fuel,push:ct.voyage.push,dry:ct.voyage.dry,places:2,habit:{line:"",turn:1,ease:1}},ox:{name:"Ox",about:"Heavy loads. Brakes without turning round",price:6e4,rent:440,size:1,hold:6e5,tank:900,push:15,dry:900,places:2,habit:{line:"Pushes back as hard as ahead, but weakly",turn:.7,ease:1,back:!0}},clipper:{name:"Clipper",about:"Short trips: twice the push",price:75e3,rent:540,size:1,hold:25e4,tank:800,push:28,dry:600,places:2,habit:{line:"Her engine gets hot and shuts off",turn:1.3,ease:1.4,heat:{up:.125,down:.15,on:.5}}},freighter:{name:"Freighter",about:"Twice the hold, a bigger tank, a place more",price:9e4,rent:650,size:1.25,hold:8e5,tank:1100,push:24,dry:1100,places:3,habit:{line:"Her tail swings on after a turn and pulls her nose",turn:.85,ease:.6,tail:{spring:3.2,still:1.1,pull:.9}}},carrier:{name:"Carrier",about:"Places for five shuttles",price:14e4,rent:1020,size:1.3,hold:6e5,tank:1200,push:26,dry:1300,places:5,habit:{line:"Slides sideways as she turns",turn:.8,ease:.9,slide:.003}}},os=Object.keys(_r);var Il=["engine","tank","legs","hold","steering","autopilot"],bf=()=>({engine:0,tank:0,legs:0,hold:0,steering:0,autopilot:0}),vf={engine:{name:"Engine",cost:[500,1200,2400],about:"15% more push"},tank:{name:"Tank",cost:[500,1200,2400],about:"25% more fuel"},legs:{name:"Legs",cost:[500,1200,2400],about:"Take a 15% harder landing"},hold:{name:"Hold",cost:[500,1200,2400],about:"20% more load"},steering:{name:"Steering help",cost:[1100],about:"Rights the ship when you let go of the keys"},autopilot:{name:"Autopilot",cost:[3e3],about:"Flies up to the mothership and down to your place. You sit in it"}};var ay=new P(0,1,0),as=(i,e,t,n,r,s,o,a=20)=>{let l=new Ze(new kt(i,e,t,a),o);return l.position.set(n,r,s),l},yo=(i,e,t,n,r,s,o)=>{let a=new Ze(new Pt(i,e,t),o);return a.position.set(n,r,s),a},bo=(i,e)=>Cl(ln[i].shape,e)??1;function ly(i,e,t,n){let r=ln[e].shape,s=ln[e].height;for(let c=0;c<t.tank;c++){let h=(r.pods.length?[-Math.PI/2,-Math.PI*.72,-Math.PI*.28]:[-Math.PI/2,Math.PI,0])[c],u=bo(e,2.5)+.27,d=Math.cos(h)*u,f=Math.sin(h)*u;i.add(as(.3,.3,.95,d,2.5,f,n.blue),as(.12,.3,.2,d,3.07,f,n.blue),as(.3,.12,.12,d,1.97,f,n.dark))}let o=t.engine?t.engine+1:0,[a,l]=r.bells?.[0]??[0,0];for(let c=0;c<o;c++){let h=c/o*Math.PI*2+.4,u=r.flame[1]*.5+.28,d=r.flame[0]+.45,f=a+Math.cos(h)*u,m=l+Math.sin(h)*u;i.add(as(.1,.2,.36,f,d,m,n.dark),as(.13,.13,.08,f,d+.2,m,n.foil))}if(e==="hauler")for(let c=0;c<t.hold;c++)for(let h of[-1.27,1.27])for(let u of[-1.27,1.27])i.add(yo(1.7,.1,1.7,h,4.42+c*.12,u,n.red));else for(let c=0;c<t.hold*4;c++){let h=Math.PI/4+c*Math.PI/2,u=2.2+Math.floor(c/4)*.42,d=bo(e,u)+.14,f=yo(.42,.38,.62,Math.cos(h)*d,u,Math.sin(h)*d,n.red);f.rotation.y=-h,i.add(f)}if(t.steering){let c=s*.8,h=bo(e,c)+.06;for(let u=0;u<4;u++)i.add(as(.05,.13,.24,Math.cos(u*Math.PI/2)*h,c,Math.sin(u*Math.PI/2)*h,n.foil))}{let c=ln[e].shape.pipe[1],h=bo(e,c),u=yo(.5,.05,.62,-h-.38,c-.3,0,n.foil);u.rotation.z=.5,i.add(yo(.36,.6,.7,-h-.08,c,0,n.dark),u)}if(t.autopilot){let c=s*vi.up,h=bo(e,c),u=new mt,d=new Ze(new di(.1,.028,8,24),n.foil);d.position.z=.17,u.add(yo(.44,.3,.3,0,0,0,n.dark),d),u.position.set(Math.sin(vi.round)*(h+.08),c,Math.cos(vi.round)*(h+.08)),u.rotation.y=vi.round,i.add(u)}}function _f(i="basic",e=bf()){let t=new mt,n=ln[i],r=n.shape,s=yf[i],o={...vu(s.look),blue:tt(5210024,.2,.4),red:tt(11883834,.1,.6)},a=new go;s.build(a,o);let l=new mt;ly(l,i,e,o),l.updateMatrixWorld(!0),l.traverse(f=>{f instanceof Ze&&a.put(f.geometry.applyMatrix4(f.matrixWorld),f.material)}),a.into(t);let[c,h,u]=r.leg;xf(a,o,{out:c,up:h,foot:n.footOut,w:u,shape:s.legs,from:r.brace,sleeves:e.legs});let d=new mt;a.into(d);for(let f=0;f<4;f++){let m=Math.PI/4+f*Math.PI/2,g=new mt,x=d.clone();g.name=`leg${f}`,g.position.set(Math.cos(m)*c,h,Math.sin(m)*c),x.position.copy(g.position).negate(),x.rotation.y=Math.PI/2-m,g.add(x),t.add(g)}return t.userData.ship=i,cy(t,o.hull,o.dark),t.traverse(f=>{f instanceof Ze&&(f.castShadow=f.receiveShadow=!0)}),t}function cy(i,e,t){let n=ct.loadingPort,[r,s,o]=n.size,a=new mt;a.name="loadingPort",a.position.x=n.offset;let l=s*Mf,c=new Ze(new Pt(r*.35,1,o*.35),t);c.name="loadingPortPost";let h=new Ze(new Pt(r,l,o),e);h.position.y=s-l/2;let u=new Ze(new Pt(.05,l*.7,o*.7),t);u.position.set(r/2+.02,h.position.y,0),a.add(c,h,u);let d=n.screen,[f,m]=d.size,g=new mt;g.name="cargoDesk",g.position.set(d.at[0],d.at[1],0),g.rotation.set(-d.tilt,Math.PI/2,0,"YXZ");let x=new Ze(new Pt(f+.08,m+.08,.08),t),p=new Ze(new sn(f,m),t);x.position.z=-.045,p.name="cargoScreen";let y=new Ze(new Pt(.1,.24,.4),t);y.position.set(d.at[0]-.09,s+.1,0),g.add(x,p),a.add(g,y);let v=new Ze(new kt(.07,.07,1,6),t);v.name="loadingPortPipe";let b=new mt;b.name="loadingPortRig",b.add(a,v),i.add(b),uy(i,0,-Sf)}var Mf=.55,Sf=.1;function uy(i,e,t){let n=ct.loadingPort,[r,s]=n.size,o=i.getObjectByName("loadingPort"),a=i.getObjectByName("loadingPortPipe");if(!o||!a)return;o.position.y=e;let l=o.getObjectByName("loadingPortPost"),c=Math.min(0,t-e)-Sf,h=s*(1-Mf);l.scale.y=h-c,l.position.y=(h+c)/2;let u=new P(n.offset-r/4,e+s-.05,0),d=ln[i.userData.ship??"basic"].shape.pipe,f=new P(d[0],d[1],0),m=new P().subVectors(f,u);a.position.copy(u).addScaledVector(m,.5),a.scale.y=m.length(),a.quaternion.setFromUnitVectors(ay,m.normalize())}var iM=new P;var rM=new Dt;var Ue=(i,e,t,n,r,s={})=>({id:i,key:e,name:t,color:n,hardness:r,solid:s.solid??r>0,fluid:s.fluid??!1,porous:s.porous??!1,soluble:s.soluble??!1,cap:s.cap??!1}),oM=Object.fromEntries([Ue(0,"air","Air",0,0),Ue(1,"void","Open cave",329485,0),Ue(2,"water","Water",4029408,0,{fluid:!0}),Ue(3,"brine","Brine",3119754,0,{fluid:!0}),Ue(4,"gas","Gas pocket",9428223,0,{fluid:!0}),Ue(5,"ice","Ice",14217471,1),Ue(16,"regolith","Regolith",10130570,1),Ue(17,"salt","Salt",15262432,1,{soluble:!0,cap:!0}),Ue(18,"siltstone","Siltstone",12098418,1),Ue(19,"sandstone","Sandstone",13805150,2,{porous:!0}),Ue(20,"shale","Shale",6120048,2,{cap:!0}),Ue(21,"limestone","Limestone",13222830,2,{soluble:!0}),Ue(22,"breccia","Impact breccia",8221800,2),Ue(23,"basalt","Basalt",4014928,3),Ue(24,"altered","Altered rock",9072527,3),Ue(25,"granite","Granite",10255218,4),Ue(26,"intrusion","Granodiorite porphyry",11683677,4),Ue(27,"ironnickel","Iron-nickel",9211796,5),Ue(28,"icyrock","Icy rock",10467528,2),Ue(29,"carbonaceous","Carbon-rich rock",3090984,2),Ue(30,"icecrust","Ice crust",13624304,1,{cap:!0}),Ue(31,"methaneice","Methane clathrate",9356758,1,{porous:!0}),Ue(32,"sand","Sand",14268282,1,{porous:!0}),Ue(33,"talus","Talus",9407108,1,{porous:!0}),Ue(34,"potassic","Potassic rock",13208184,4),Ue(35,"phyllic","Bleached rock",14998724,3),Ue(36,"propylitic","Green altered rock",7309918,3),Ue(37,"gossan","Gossan",10834730,2,{porous:!0}),Ue(38,"skarn","Skarn",8014394,4),Ue(39,"gabbro","Gabbro",4147780,4),Ue(40,"peridotite","Peridotite",6122298,4),Ue(41,"dolerite","Dolerite",3356477,4),Ue(42,"leucogranite","Leucogranite",14274502,4),Ue(43,"bif","Banded iron formation",9059122,4),Ue(44,"potash","Potash salt",14256746,1,{soluble:!0,cap:!0}),Ue(45,"laterite","Laterite",11818286,2,{porous:!0}),Ue(46,"impactmelt","Impact melt rock",4867652,3),Ue(47,"kimberlite","Kimberlite",5203056,2),Ue(48,"veinquartz","Vein quartz",15921386,4),Ue(49,"cryoice","Ammonia ice",11131088,1),Ue(50,"stainedice","Salt-stained ice",11569770,1),Ue(51,"pallasite","Pallasite",9210442,5),Ue(52,"gravel","River gravel",10720375,1,{porous:!0}),Ue(53,"brick","Brick",10769722,2,{cap:!0}),Ue(54,"glass","Glass",13625586,2,{cap:!0}),Ue(55,"cutstone","Cut stone",14209212,2,{cap:!0}),Ue(56,"probealloy","Probe alloy",12174028,3)].map(i=>[i.id,i]));var uM={5:1,30:.9,50:.9,49:.85,31:.5,28:.4};var ls=["solar","extractor","generator","hatch","storage","belt","pole","battery","lamp","polelamp","upbelt","lift","biglift","smr","bigreactor","enricher","venttap","yardarm","fork","fuelmaker","railcrane","rail","launcher"];var hM={solar:1,extractor:1,generator:1,hatch:2,storage:2,belt:100,pole:20,battery:2,lamp:20,polelamp:10,upbelt:ct.belts.upKit,fork:ct.belts.forkKit,lift:1,biglift:1,smr:1,bigreactor:0,enricher:1,venttap:1,yardarm:1,fuelmaker:1,railcrane:1,rail:6,launcher:0};var Tu=["expedition","pearl"],vo=ct.gear,pM={machine:{name:"Machine",about:"Every base has one",price:0,kg:vo.muleKg,speed:vo.muleSpeed,loaded:vo.muleSpeedLoaded,uphill:vo.muleUphillMin,head:ct.weather.muleHead,waits:!0,steady:1},expedition:{name:"Expedition",about:"As quick uphill as on the flat, and drives on in storms",price:5e3,kg:16e3,speed:4.5,loaded:2.8,uphill:1,head:0,waits:!1,steady:1.5},pearl:{name:"Pearl",about:"The biggest bed, and the fastest",price:9e3,kg:25e3,speed:7,loaded:4.5,uphill:vo.muleUphillMin,head:ct.weather.muleHead,waits:!0,steady:1}};var Au={solar:{cr:150,n:1},battery:{cr:100,n:1},pole:{cr:25,n:5},lamp:{cr:25,n:5},polelamp:{cr:40,n:5},storage:{cr:200,n:1},hatch:{cr:150,n:1},extractor:{cr:400,n:1},generator:{cr:400,n:1},belt:{cr:30,n:10},upbelt:{cr:50,n:10},fork:{cr:40,n:1},lift:{cr:500,n:1},biglift:{cr:1200,n:1},venttap:{cr:500,n:1},fuelmaker:{cr:800,n:1},enricher:{cr:1200,n:1},yardarm:{cr:2500,n:1},railcrane:{cr:1500,n:1},rail:{cr:400,n:1},launcher:{cr:1e4,n:1},smr:{cr:2500,n:1},bigreactor:{cr:12e3,n:1}},Ru={suit1:80,suit2:600,suit3:2e3,helmet1:40,helmet2:300,helmet3:1500,breath1:80,breath2:500,breath3:1800,jet1:100,jet2:600,jet3:2e3,backpack1:30,backpack2:250,backpack3:900,boots1:30,boots2:250,boots3:900,laser1:120,laser2:900,laser3:3e3,pack:40,charge:8,fuel:300};var hy={builder:"Builder",storage:"Storage unit",extractor:"Water extractor",enricher:"Enricher",port:"Cargo box",yardarm:"Yard tower arm",railcrane:"Yard rail crane"},Cu=Object.keys(hy);var Iu={hold:{name:"Her hold",about:"200 t more",cost:[2500,6e3,12e3]},tank:{name:"Her tank",about:"25% more fuel",cost:[2e3,5e3,1e4]},engine:{name:"Her engine",about:"20% more push",cost:[2e3,5e3,1e4]},bay:{name:"Her bay",about:"Room for one more shuttle",cost:[1e3,2500,5e3]},autopilot:{name:"Her autopilot",about:"Flies her trips by herself",cost:[12e3]}},yM=Object.keys(Iu);var dy=(i,e="standard")=>{let t=_r[e];return{hold:t.hold+2e5*i.hold,tank:t.tank*(1+.25*i.tank),push:t.push*(1+.2*i.engine),places:t.places+i.bay,autopilot:i.autopilot>=1,dry:t.dry,habit:t.habit}},fy={hold:3,tank:3,engine:3,bay:3,autopilot:1},bM=os.map(i=>dy(fy,i)).reduce((i,e)=>({hold:Math.max(i.hold,e.hold),tank:Math.max(i.tank,e.tank),push:Math.max(i.push,e.push),places:Math.max(i.places,e.places),autopilot:!0,dry:Math.max(i.dry,e.dry),habit:i.habit}));var MM=[-Math.PI/2,0,0],SM=[-Math.PI/2,0,0];var cs={moon:{id:"moon",name:"Calm moon",gravity:1.6,wind:0,amp:11,freq:.014285714285714285,macroAmp:100,macroFreq:.0014285714285714286,padRadius:[5,9],landingAreas:[4,6],orePerKm2:260,surface:[5198944,7304320,9409696,12106950],rock:[3882826,2895672],geology:{composition:"rocky",age:[3.5,4.5],tectonics:[0,.1],volcanism:[0,.2],water:["none"],impacts:[.7,1],heatGradient:[1,2],surfaceTemp:[-40,-10]},relief:[150,200],landforms:{crater:1,glassCrater:.5,rings:.6,spires:.7,faultCliff:.2,rille:.4},windDir:[1,0],craters:{f:.035,ds:[100,250],d:[24,500],wear:0}},storm:{id:"storm",name:"Storm world",gravity:3.8,wind:2.6,amp:16,freq:.016666666666666666,macroAmp:55,macroFreq:.0016666666666666668,padRadius:[4.5,8],landingAreas:[3,5],orePerKm2:300,surface:[3810630,6044526,8016784,10977208],rock:[2890294,4007241],geology:{composition:"rocky",age:[2,4],tectonics:[.3,.6],volcanism:[.1,.4],water:["ancient"],impacts:[.1,.3],heatGradient:[2.5,4],surfaceTemp:[10,30]},relief:[250,350],landforms:{canyon:1,mesas:.7,faultCliff:.8,dunes:.8,sinkholes:.6,vents:.7,cracks:.5,blades:.4,crater:1,saltDome:.5,fan:.6,dryLake:.5},windDir:[.6,-.8],craters:{f:.02,ds:[40,40],d:[40,400],wear:.5}},asteroid:{id:"asteroid",name:"Asteroid",gravity:.6,wind:0,amp:26,freq:.02631578947368421,macroAmp:90,macroFreq:.0022222222222222222,padRadius:[3.5,6],landingAreas:[3,4],orePerKm2:380,surface:[4076844,5918016,8022616,10127990],rock:[3024415,4010537],geology:{composition:"iron",age:[4,4.6],tectonics:[0,0],volcanism:[0,0],water:["none"],impacts:[.8,1],heatGradient:[.5,1],surfaceTemp:[-80,-50]},relief:null,landforms:{},windDir:[1,0],craters:null},giant:{id:"giant",name:"Heavy giant",gravity:7,wind:.8,amp:30,freq:.01818181818181818,macroAmp:70,macroFreq:.0015384615384615385,padRadius:[4,7.5],landingAreas:[5,8],orePerKm2:320,surface:[3807754,6959125,9062946,12614208],rock:[2757126,4004876],geology:{composition:"rocky",age:[1,3],tectonics:[.6,1],volcanism:[.5,1],water:["none","ancient"],impacts:[.1,.3],heatGradient:[4,7],surfaceTemp:[30,60]},relief:[400,500],landforms:{volcano:1,caldera:.5,ridges:1,faultCliff:.8,columns:.5,spires:.6,lavaFlow:.8,plateau:.5,canyon:.6},windDir:[1,0],craters:null},ice:{id:"ice",name:"Ice moon",gravity:1.2,wind:.3,amp:9,freq:.014285714285714285,macroAmp:35,macroFreq:.0014285714285714286,padRadius:[4.5,8],landingAreas:[3,6],orePerKm2:280,surface:[10466504,12374240,14214896,15923455],rock:[8229800,6255752],geology:{composition:"icy",age:[1,4],tectonics:[.2,.5],volcanism:[0,.2],water:["frozen"],impacts:[.3,.6],heatGradient:[.5,1.5],surfaceTemp:[-180,-140]},relief:[200,300],landforms:{pits:.8,cracks:.8,blades:.6,trough:1,vents:.6,doubleRidge:1,chaos:.5,crater:1},windDir:[1,0],craters:{f:.003,ds:[24,24],d:[24,400],wear:.3}}},wM=Object.keys(cs);var py=Math.sqrt(.9159),Pu=[[1,0],[-1,0],[0,1],[0,-1]],_o={standard:{brake:[-61,3,3],nose:[-55.5,4.6,4.6],tail:[45,2.9,2.9],tip:[18,36],lift:.8},ox:{brake:[-64,3.9,2.6],nose:[-52,6.6,5.6],tail:[45,7.6,7.1],tip:[22,34]},clipper:{brake:[-60,3.6,1.9],nose:[-52,6.6,3.3],tail:[44,6.6,3.7],tip:[27,38]},freighter:{brake:[-71.6,12,2.6],nose:[-61,17.2,3.4],tail:[55,24.6,6.2],tip:[20,42]},carrier:{brake:[-79.6,7,3],nose:[-70,14.5,4.2],tail:[58,25.8,4.8],tip:[36,55]}},Mo=({brake:i,nose:e,tail:t,tip:n,lift:r=0})=>[...Pu.map(([s,o])=>({at:[s*i[1],o*i[2],i[0]],dir:[s*.29,o*.29,-py],job:"brake"})),...Pu.map(([s,o])=>({at:[s*e[1],o*e[2],e[0]],dir:[s,o,0],job:"nose"})),...Pu.map(([s,o])=>({at:[s*t[1],s?r:o*t[2],t[0]],dir:[s,o,0],job:"tail"})),...[-n[0],n[0]].flatMap(s=>[-1,1].map(o=>({at:[s,0,n[1]],dir:[0,o,0],job:"tip"})))],my={standard:Mo(_o.standard),ox:Mo(_o.ox),clipper:Mo(_o.clipper),freighter:Mo(_o.freighter),carrier:Mo(_o.carrier)};var OM=Math.PI*2;var gy={standard:{nose:-64.2,reach:12.65,seat:-58},ox:{nose:-65.5,reach:10.25,seat:-58},clipper:{nose:-64.4,reach:24.8,seat:-50},freighter:{nose:-75.9,reach:12.05,seat:-70},carrier:{nose:-82.9,reach:28.25,seat:-78}},Ef=i=>gy[i].nose*_r[i].size;var $e={x:32,z0:-20,z1:17,height:11};var xy=[["suit1","suit2","suit3"],["helmet1","helmet2","helmet3"],["breath1","breath2","breath3"],["jet1","jet2","jet3"],["backpack1","backpack2","backpack3"],["boots1","boots2","boots3"],["laser1","laser2","laser3"],["pack","charge","fuel"]],_i={x:-$e.x+.6,z:1.5,step:1.5,y:[.35,1.15,1.95],size:.62},Wi={x:$e.x-1.1,z:-12,step:2.5,y:[.3,2.35],size:1.7},ku={hold:-9,tank:-3,engine:3,bay:9,autopilot:15},Uu=-18.2,yy={standard:-19,ox:-23.4,clipper:19.6,freighter:23.8,carrier:28.2},Lu=Uu+1.6,by=.0175,Du={x:-25,z:-13.5},Nu={expedition:{x:-28.3,z:-13.5},pearl:{x:-28.3,z:-17.9}},zn={x:-$e.x+.75,z:-9.9,step:1.5,shelf:1.55,y:{next:1.27,speed:.8}},vy=-9.5,_y=5,My=9.5,_n=(i,e,t,n,r,s)=>({lo:[i-n,e-r,t-s],hi:[i+n,e+r,t+s]});function Sy(i){let e=ln[i],t=e.shape,n=Math.max(...t.body.filter(d=>d[0]<=2.5&&d[1]>=2.5).map(d=>d[2])),r=e.footOut*Math.SQRT1_2,s=[],o=(d,f,m,g,x,p=x,y=x)=>s.push({part:d,..._n(f,m,g,x,p,y)});for(let[d,f]of t.bells??[[0,0]])o("engine",d,t.flame[0]+.25,f,.6*t.flame[1]+(t.bells?.1:.35),t.bells?.3:.45);for(let[d,f]of[[1,1],[-1,1],[-1,-1],[1,-1]])o("legs",d*r*(t.bells?1:.9),.55,f*r*(t.bells?1:.9),.5,.6),i!=="hauler"?o("hold",d*(n+.2)*Math.SQRT1_2,2.6,f*(n+.2)*Math.SQRT1_2,.42,.75):o("hold",d*1.3,3.4,f*1.3,.95,1.2);for(let[d,f]of[[0,-1],[-1,0],[1,0]])o("tank",d*(n+.35),2.45,f*(n+.35),.4,.75);let a=e.height*.86,l=e.height*.09,c=Math.max(...t.body.filter(d=>d[1]>a-l&&d[0]<a+l).map(d=>Math.max(d[2],d[3])));o("steering",0,a,0,c+.05,l);let h=vi.up*e.height,u=Cl(t,h)+.12;return o("autopilot",Math.sin(vi.round)*u,h,Math.cos(vi.round)*u,.3,e.height*.045),s}var Xi={x:-15.4,z:-17.5},mn={x:-11.75,z:$e.z0+.35},Mr={w:.6,deep:1.1},gn={half:1.1,z0:mn.z,z1:-56};function wf(i,e){let t=[],n=[],r=[],s=[{x0:-$e.x,x1:_i.x+.45,z0:_i.z-1,z1:_i.z+7*_i.step+1},{x0:Wi.x-1.1,x1:$e.x,z0:Wi.z-1.4,z1:Wi.z+(Math.ceil(ls.length/2)-1)*Wi.step+1.4},{x0:-$e.x,x1:zn.x+.5,z0:zn.z-.8,z1:zn.z+(Cu.length-1)*zn.step+.8},...[Du,...Tu.map(u=>Nu[u])].map(u=>({x0:u.x-1.1,x1:u.x+1.1,z0:u.z-1.7,z1:u.z+1.7}))],o=(u,d)=>(d-(u-1)/2)*Math.min(My,50/Math.max(1,u-1));xo.forEach((u,d)=>t.push({id:u,n:null,x:o(xo.length,d),z:vy}));let a=[...i].sort((u,d)=>Number(u.wrecked)-Number(d.wrecked)).slice(0,8);a.forEach((u,d)=>t.push({id:u.id,n:u.n,x:o(a.length,d),z:_y}));let l=t.filter(u=>u.n!==null),c=l.find(u=>u.n===e)??l[0],h=c&&Ey(c);h&&(n.push({thing:{kind:"aboard"},..._n(h.x,1.7,h.z,.75,1.7,.6),reach:6}),s.push({x0:h.x-.45,x1:h.x+.45,z0:h.z-.5,z1:h.z+.5}));for(let u of t){let d=ln[u.id],f=d.footOut*Math.SQRT1_2,m=Math.max(...d.shape.body.filter(p=>p[0]<1.6).map(p=>Math.max(p[2],p[3])));r.push({x:u.x,z:u.z,r:m});for(let[p,y]of[[1,1],[-1,1],[-1,-1],[1,-1]])r.push({x:u.x+p*f,z:u.z+y*f,r:.35});let g=u.n===null?{kind:"sale",id:u.id}:{kind:"mine",n:u.n,part:null};if(!(u.n===null||!i.find(p=>p.n===u.n).wrecked)){n.push({thing:g,..._n(u.x,d.height*.4,u.z,d.footOut*.8,d.height*.4,d.footOut*.8),reach:9});continue}for(let[p,y,v,b]of d.shape.body)n.push({thing:g,..._n(u.x,(p+y)/2,u.z,Math.max(v,b)*.92,(y-p)/2,Math.max(v,b)*.92),reach:9});if(u.n===null)for(let[p,y,v,b,A]of d.shape.pods)n.push({thing:g,..._n(u.x+p,(v+b)/2,u.z+y,A,(b-v)/2,A),reach:9});else for(let p of Sy(u.id))n.push({thing:{kind:"mine",n:u.n,part:p.part},lo:[p.lo[0]+u.x,p.lo[1],p.lo[2]+u.z],hi:[p.hi[0]+u.x,p.hi[1],p.hi[2]+u.z],reach:9})}xy.forEach((u,d)=>u.forEach((f,m)=>n.push({thing:{kind:"item",id:f},..._n(_i.x,_i.y[m]+.35,_i.z+d*_i.step,.45,.36,_i.step*.48),reach:5}))),ls.forEach((u,d)=>{let f=Math.floor(d/2);n.push({thing:{kind:"machine",id:u},..._n(Wi.x,Wi.y[d%2]+.9,Wi.z+f*Wi.step,1,.98,1.2),reach:6})});for(let u of Object.keys(ku))n.push({thing:{kind:"her",part:u},..._n(ku[u],1.3,Uu,1,1.3,1),reach:6}),r.push({x:ku[u],z:Uu,r:1});for(let u of os){let d=-Ef(u)*by,f=d+.1,m=1.1+d*1.25,g=yy[u];n.push({thing:{kind:"hull",id:u},..._n(g,m/2,Lu,f,m/2,1),reach:6}),s.push({x0:g-f,x1:g+f,z0:Lu-.8,z1:Lu+.95})}Cu.forEach((u,d)=>{let f=zn.z+d*zn.step,m=zn.step*.48;n.push({thing:{kind:"arm",id:u,what:"next"},lo:[zn.x-.45,1.06,f-m],hi:[zn.x+.47,2.6,f+m],reach:5}),n.push({thing:{kind:"arm",id:u,what:"speed"},lo:[zn.x-.45,.55,f-m],hi:[zn.x+.47,1.03,f+m],reach:5})}),n.push({thing:{kind:"jets"},..._n(Du.x,.8,Du.z,1,.9,1.6),reach:6});for(let u of Tu)n.push({thing:{kind:"mule",id:u},..._n(Nu[u].x,.8,Nu[u].z,1,.9,1.6),reach:6});n.push({thing:{kind:"office"},..._n(Xi.x,1.1,Xi.z,1.3,1.1,.5),reach:6}),s.push({x0:Xi.x-1.35,x1:Xi.x+1.35,z0:Xi.z-.5,z1:Xi.z+.5});for(let u of[-1,1]){let d=Xi.x+u*1.75;s.push({x0:d-.08,x1:d+.08,z0:$e.z0,z1:Xi.z+.35})}n.push({thing:{kind:"gate"},..._n(mn.x,1.3,mn.z,gn.half,1.3,.15),reach:6});for(let u of[-1,1]){let d=mn.x+u*(gn.half+Mr.w/2);s.push({x0:d-Mr.w/2,x1:d+Mr.w/2,z0:mn.z-Mr.deep/2,z1:mn.z+Mr.deep/2})}return{ships:t,targets:n,rects:s,posts:r,out:h??null}}function Ey(i){let e=Math.max(...ln[i.id].shape.body.filter(n=>n[0]<=3.4&&n[1]>=1.6).map(n=>Math.max(n[2],n[3]))),t=e+.75;return{x:i.x,z:i.z+t,back:t}}var Tf=[...xo,...os],us=i=>Object.hasOwn(ln,i),Af=i=>us(i)?ln[i].name:_r[i].name;var wy={storm:13081343,giant:16754800,ice:10475775},Fu="station",qi="giant-1004",Ty=[{id:qi,round:"",R:54,r:0,a0:0,cap:88,capV:.6,ring:!0},{id:Fu,round:qi,R:0,r:165,a0:0,cap:14,capV:.1},{id:"ice-1005",round:qi,R:14,r:265,a0:2.3,lean:.03,cap:48,capV:.24},{id:"asteroid-1003",round:qi,R:5,r:345,a0:-1.9,lean:.05,cap:32,capV:.15},{id:"moon-1001",round:qi,R:17,r:433.2,a0:.55,lean:-.02,cap:56,capV:.26,locked:!0},{id:"storm-1002",round:qi,R:30,r:500,a0:-.7,lean:.02,cap:80,capV:.4},{id:"giant-7",round:qi,R:40,r:700,a0:1.5,lean:-.015,cap:72,capV:.55},{id:"storm-8",round:"giant-7",R:20,r:118,a0:3.6,lean:.04,cap:46,capV:.33}],Ay=(i,e)=>{let[t,n]=i.split("-"),r=cs[t]?.name??i;return e?`${r} ${n}`:r};function Ry(i){let e=[],t=new Map;for(let n of i)t.set(n.id.split("-")[0],(t.get(n.id.split("-")[0])??0)+1);for(let n of i){let r=n.id===Fu?null:n.id.split("-")[0],s=e.find(o=>o.id===n.round)??null;e.push({id:n.id,name:r?Ay(n.id,t.get(r)>1):"Station",type:r,R:n.R,mu:r?cs[r].gravity*.001*n.R*n.R:0,parent:s,r:n.r,a0:n.a0,w:s?Math.sqrt(s.mu/n.r**3):0,lean:n.lean??0,cap:n.cap,capV:n.capV,ring:!!n.ring,air:r&&wy[r]||0,locked:!!n.locked})}return e}var Ou={moon:16,ice:14,asteroid:5,storm:26,giant:40};function Rf(i=[]){let e=[...Ty],t=new Set(e.map(n=>n.id));for(let n of[...i].sort()){let r=n.split("-")[0],s=Number(n.split("-")[1])||0;if(t.has(n)||!(r in Ou))continue;let o=Ou[r],a=(s*7+Object.keys(Ou).indexOf(r))%12;t.add(n),e.push({id:n,round:qi,R:o,r:900+a*60,a0:s*2.4%(Math.PI*2),cap:o*1.4+28,capV:.15+o*.008})}return Ry(e)}var JM={x:0,y:Math.sin(ct.voyage.sunLift),z:-Math.cos(ct.voyage.sunLift)};var vt=(i,e,t,n,r,s={})=>({id:i,slot:e,tier:t,name:n,kg:r,stats:s}),So={suit1:vt("suit1","suit",1,"Slim suit",10,{loadN:300}),suit2:vt("suit2","suit",2,"Miner's suit",14,{loadN:400}),suit3:vt("suit3","suit",3,"Hard suit",20,{loadN:550}),helmet1:vt("helmet1","helmet",1,"Basic helmet",3,{lampRange:8,survey:0}),helmet2:vt("helmet2","helmet",2,"Lamp helmet",4,{lampRange:15,survey:0}),helmet3:vt("helmet3","helmet",3,"Survey helmet",5,{lampRange:30,survey:3}),breath1:vt("breath1","breath",1,"Breathing pack, 10 min",12,{airSeconds:600}),breath2:vt("breath2","breath",2,"Breathing pack, 20 min",16,{airSeconds:1200}),breath3:vt("breath3","breath",3,"Breathing pack, 40 min",22,{airSeconds:2400}),jet1:vt("jet1","jet",1,"Jetpack, 3 s",15,{jetSeconds:3,jetLift:5}),jet2:vt("jet2","jet",2,"Jetpack, 5 s",20,{jetSeconds:5,jetLift:6}),jet3:vt("jet3","jet",3,"Jetpack, 8 s",26,{jetSeconds:8,jetLift:8}),backpack1:vt("backpack1","backpack",1,"Backpack, 60 kg",3,{backpackKg:60}),backpack2:vt("backpack2","backpack",2,"Backpack, 120 kg",4,{backpackKg:120}),backpack3:vt("backpack3","backpack",3,"Backpack, 200 kg",6,{backpackKg:200}),boots1:vt("boots1","boots",1,"Boots",3,{stepUp:.55,speed:1}),boots2:vt("boots2","boots",2,"Strider boots",4,{stepUp:.7,speed:1.1}),boots3:vt("boots3","boots",3,"Climber boots",5,{stepUp:.85,speed:1.2}),laser1:vt("laser1","hand",1,"Laser 1",9,{toolTier:1}),laser2:vt("laser2","hand",2,"Laser 2",9,{toolTier:2}),laser3:vt("laser3","hand",3,"Laser 3",9,{toolTier:3}),pack:vt("pack","hand",1,"Battery pack",4),charge:vt("charge","hand",1,"Charge",2.5),fuel:vt("fuel","hand",1,"Fuel canister",1)},Cy=Object.keys(So);var Iy=[4,12,60],dt=(i,e,t,n,r,s,o=!1)=>({id:i,name:e,symbol:t,tier:n,color:r,value:Iy[n],exotic:o,grade:s}),Cf=[dt("iron","Iron","Fe",0,12611658,[20,65,"% Fe"]),dt("aluminium","Aluminium (bauxite)","Al",0,15120800,[25,60,"% Al\u2082O\u2083"]),dt("potash","Potash","K",0,15764058,[8,35,"% K\u2082O"]),dt("sulfur","Sulfur","S",0,16769098,[5,60,"% S"]),dt("water","Water","H\u2082O",0,10479871,[2,100,"% H\u2082O"]),dt("salts","Sea salts","NaCl",0,16052198,[10,80,"% salts"]),dt("copper","Copper","Cu",1,14715466,[.1,5,"% Cu"]),dt("molybdenum","Molybdenum","Mo",1,9413560,[.005,.5,"% Mo"]),dt("nickel","Nickel","Ni",1,12107952,[.3,5,"% Ni"]),dt("chromium","Chromium","Cr",1,7049067,[10,50,"% Cr\u2082O\u2083"]),dt("tin","Tin","Sn",1,14211296,[.1,2,"% Sn"]),dt("tungsten","Tungsten","W",1,10129520,[.1,2,"% WO\u2083"]),dt("lithium","Lithium","Li",1,15769808,[.5,3,"% Li\u2082O"]),dt("uranium","Uranium","U",1,12124e3,[.02,1,"% U\u2083O\u2088"]),dt("ree","Rare earths","REE",1,13660415,[.5,10,"% REO"]),dt("titanium","Titanium","Ti",1,8359848,[2,15,"% TiO\u2082"]),dt("silver","Silver","Ag",1,15265522,[30,1e3,"g/t Ag"]),dt("methane","Methane","CH\u2084",1,8376520,[1,15,"% CH\u2084"]),dt("ammonia","Ammonia","NH\u2083",1,10406143,[1,30,"% NH\u2083"]),dt("gold","Gold","Au",2,16765514,[.3,30,"g/t Au"]),dt("pgm","Platinum metals","PGE",2,14738687,[.5,20,"g/t PGE"]),dt("helium3","Helium-3","He-3",2,16756991,[1,20,"ppb He-3"]),dt("moonglass","Moon glass","glass",2,16054527,[5,60,"% glass"],!0),dt("stormpearl","Storm pearl","pearl",2,14074111,[1,20,"% concretions"],!0),dt("ionsalt","Ion salt","ClO\u2084",1,16747248,[.5,10,"% perchlorate"],!0),dt("voidcrystal","Void crystal","crystal",2,10120447,[1,25,"% crystals"],!0),dt("corediamond","Core diamond","C",2,16777215,[.05,2,"ct/t"],!0),dt("frostopal","Frost opal","opal",2,12121343,[2,40,"% opal"],!0)],If=Object.fromEntries(Cf.map(i=>[i.id,i])),Pf=Cf.map(i=>i.id);var sS={5:.92,30:.92,31:.95,49:.96,50:1.1,16:1.5,32:1.6,33:1.6,52:1.8,45:1.9,44:2,28:2,17:2.2,29:2.2,19:2.3,22:2.4,37:2.4,18:2.5,20:2.5,21:2.6,35:2.6,48:2.6,42:2.6,24:2.65,34:2.65,25:2.7,26:2.7,36:2.7,46:2.8,47:2.8,23:2.9,41:2.9,39:3,38:3.2,40:3.3,43:3.4,51:4.8,27:7.8,53:1.8,55:2.3,54:2.5,56:.8};var hb=["suit","helmet","breath","jet","backpack","boots"],db=["belt1","belt2","belt3","belt4"],fb=["right","left",...db],bS=[...hb,...fb];var Lf={iron:[125,124,124,123,123,122,122,122,121,121,120,120,128,127,126,126,125,125,124,123,123,122,121,121,114,114,113,113,112,112,111,111,110,110,109,109,95,95,95,95,94,94,94,94,93,93,93,93,84,84,84,84,84,85,85,85,85,85,85,85,91,91,91,92,92,92,92,92,93,93,93,93,99,99,99,100,100,100,100,101,101,101,101,102,103,103,103,103,103,104,104,104,104,104,104,105,107,107,107,107,107,107,107,107,107,106,106,106,94,94,94,94,94,94,94,94,94,94,94,94,98,98,98,98,98,98,98,98,98,98,98,98,102,102,102,102,102,102,102,102,102,102,102,102,99,99,99,99,99,100,100,100,100,100,100,100,109,109,109,109,109,109,109,109,109,109,108,108,128,128,127,126,125,125,124,123,123,122,121,121,206,202,198,195,191,188,185,181,178,176,173,170,173,165,167,166,163,165,166,161,159,161,162,160,167,174,183,185,202,200,201,225,267,291,325,303,296,273,279,267,253,233,222,213,162,101,73,78,80,83,70,65,68,77,90,104,85,91,103,108,127,128,139,169,156,136,118,135,129,135,140,144,156,160,143,149,145,138,137,139,137,115,102,102,104,104,106,107,99,97,92,77,71,82,87,94,111,115,104,103,94,87,98,106,104,103,105,104,97,92,84,86,75,68,71,68,61,60,54,50,51,47,44,40,47,49,41,45,46,43,39,34,36,41,50,55,51,49,55,59,58,60,75,83,85,95,94,76,69,64,77,87,82,71,75,85,91,94,87,82,84,84,84,88,91,100,101,97,108,127,125,136,147,159,175,135,135,128,123,133,137,125,126,119,130,143,148,164,165,157,161,198,211,198,199,208,235,236,228,168,127,124,96,116,131,140,148,145,124,123,101,100,92,85,85,101,110,114,114,103,92,99,99,94,103,100,110,114,112,102,89,92,96,87,86,81,75,82,81,82,80,84,80,78,78,74,78,80,83,83,83,85,86,81,87,89,92,86,86,85,88,82,82],aluminium:[93,88,94,91,91,93,93,105,120,112,92,86,86,85,84,78,72,71,72,70,67,64,63,61,65,70,71,73,73,71,73,73,71,66,66,69,69,70,67,66,68,71,75,75,72,71,69,74,81,88,91,91,95,102,109,107,115,125,140,138,151,140,131,134,127,128,133,135,126,120,119,119,114,114,115,113,113,105,103,103,99,94,102,105,110,110,113,107,111,107,108,116,109,108,107,102,99,97,95,93,90,86,86,86,87,85,84,81,79,77,76,83,86,85,91,93,97,96,96,101,110,110,104,96,97,100,105,103,108,101,100,106,110,109,102,102,105,100,96,94,92,87,90,92,94,94,97,94,93,94,93,90,91,92,97,97,98,101,99,95,99,100,102,103,100,104,106,109,113,118,115,119,111,115,116,115,117,123,122,124,122,125,132,125,115,114,117,122,120,125,133,144,152,155,152,163,176,150,151,146,145,154,155,159,157,156,150,151,148,140,141,129,121,122,124,117,119,134,144,140,135,136,140,124,113,94,81,65,62,58,59,63,65,70,74,86,81,83,86,96,99,90,97,102,89,84,87,92,94,102,101,101,105,108,110,115,111,110,109,102,99,94,90,88,94,97,96,91,89,85,85,84,94,90,89,96,94,95,89,87,87,87,85,89,86,90,87,86,85,84,84,89,86,90,95,99,97,94,100,92,88,88,86,89,89,83,81,77,79,76,74,76,76,79,79,82,82,85,88,89,87,92,96,96,99,104,106,108,107,106,107,114,117,119,117,116,123,122,115,125,127,124,114,112,111,111,106,104,101,101,101,100,96,95,97,94,95,94,97,97,97,92,88,80,81,87,91,96,96,100,106,110,109,113,118,124,130,129,131,136,146,150,133,135,150,160,170,156,135,121,113,114,104,105,109,112,116,112,106,108,105,101,100,98,101,101,101,100,100,99,101,114,116,112,105,104,108,114,113,111,111,114,114,101,103,106,108,107,109,114,114,116,126,122,133,141,142,133,121,124,125,116,117],potash:[121,120,119,113,113,113,113,113,112,112,112,112,111,114,113,127,131,130,128,126,125,124,123,122,121,120,119,118,117,116,115,118,118,117,116,115,113,112,112,111,111,110,110,109,109,108,108,108,107,107,107,107,106,106,106,106,105,105,105,105,105,104,104,104,104,103,103,103,102,102,102,102,101,101,101,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,112,127,129,133,133,132,132,131,130,129,129,128,127,127,126,138,137,136,135,134,133,132,131,134,148,146,145,144,142,141,139,138,137,135,134,133,132,134,136,135,133,150,155,152,246,332,318,306,294,283,272,263,254,246,253,288,277,267,257,224,187,146,144,142,140,126,120,107,106,104,96,95,94,94,93,95,94,94,108,97,96,94,99,122,121,119,116,115,118,128,126,125,119,117,116,67,114,113,112,111,109,90,89,89,88,88,88,89,89,90,91,91,92,92,72,66,72,74,75,71,72,72,73,73,74,74,75,76,80,81,81,81,81,81,81,82,82,82,82,82,82,82,82,77,57,58,58,59,60,60,89,62,63,63,64,66,68,69,70,71,72,73,74,75,76,77,77,78,79,80,81,82,83,84,85,97,105,105,106,106,106,106,106,106,106,108,98,95,89,90,92,97,99,103,106,104,103,107,122,135,145,159,193,261,280,287,295,294,284,267,260,313,370,342,308,272,230,184,153,136,123,120,116,105,93,85,74,77,79,78,76,73,68,65,63,65,66,67,67,65,63,62,60,61,63,65,68,72,75,77,77,76,75,74,73,73,74,75,76,78,82,82,82,81,79,76,75,76],copper:[118,117,129,130,132,123,131,138,140,125,117,111,109,108,105,107,99,95,95,94,98,99,99,91,87,90,90,89,89,92,100,99,95,88,84,86,89,87,85,77,71,74,77,78,75,66,66,71,75,78,81,80,93,102,107,104,109,111,122,130,131,125,126,125,119,129,132,130,125,120,127,125,111,108,109,110,112,92,84,85,82,83,95,97,104,102,103,101,106,110,103,95,89,87,81,75,72,71,75,78,75,72,71,70,72,69,68,64,62,62,60,65,67,63,73,74,79,78,79,81,86,85,82,80,86,85,89,92,98,96,92,95,93,93,92,88,90,87,83,80,78,76,79,82,85,89,92,92,93,97,94,88,89,90,96,97,101,103,101,97,101,104,105,108,110,117,125,134,146,165,177,171,156,152,157,157,158,163,167,166,165,168,172,170,161,172,174,180,180,187,194,204,207,213,213,261,318,273,283,272,259,247,224,206,171,167,187,219,211,200,208,190,189,193,164,151,159,174,182,183,173,166,166,147,132,92,69,56,59,60,68,80,83,90,93,109,109,109,115,119,125,114,123,126,110,104,107,115,120,128,129,138,143,146,139,137,128,130,137,127,117,104,107,107,113,118,118,115,110,102,105,104,112,111,106,110,110,110,105,99,100,97,96,100,99,100,98,99,99,96,89,88,91,90,93,91,89,87,87,84,76,75,78,79,83,77,72,68,69,70,65,63,61,64,70,69,67,67,71,70,71,71,83,87,88,92,91,89,88,91,95,104,106,110,110,111,115,114,111,112,112,114,103,100,100,103,103,101,99,106,108,108,101,99,100,97,98,98,100,104,104,98,89,87,90,100,110,112,115,115,121,132,134,141,148,152,164,153,148,145,143,148,145,141,143,144,147,144,132,126,104,110,106,105,110,114,123,121,119,118,110,112,112,110,109,104,106,109,107,106,111,120,128,121,117,111,113,116,110,107,107,111,115,107,110,113,111,109,112,120,120,130,142,140,135,138,144,143,142,149,149,148,133],nickel:[87,85,113,108,104,100,110,129,126,105,98,92,96,96,96,98,91,89,91,86,80,77,75,73,77,80,75,74,73,71,74,71,68,62,54,56,58,59,59,60,59,58,53,51,48,50,52,59,65,70,69,68,79,82,83,79,87,93,105,120,135,119,105,103,101,111,121,126,119,115,121,116,112,118,115,115,115,111,104,102,106,102,101,96,103,113,115,106,109,103,100,99,95,93,90,87,80,79,79,79,74,66,64,60,61,57,61,57,63,69,75,76,81,78,86,97,106,110,119,121,125,145,154,145,150,124,120,118,127,113,108,108,104,97,92,95,106,100,90,84,77,74,78,82,94,94,102,109,106,112,113,106,105,107,115,113,125,134,129,121,126,134,131,138,145,158,170,196,207,200,177,163,138,167,182,162,155,167,160,155,162,169,177,174,181,170,152,153,145,125,121,133,143,145,143,169,195,188,236,265,251,263,249,259,266,287,310,322,320,244,189,153,160,165,159,132,139,138,152,137,121,104,92,86,80,54,48,43,51,47,44,51,57,68,73,89,79,83,76,76,82,84,100,115,97,85,85,93,98,102,98,102,108,118,110,108,99,91,97,89,83,78,74,77,84,88,81,80,78,78,77,76,85,85,82,88,89,91,87,82,79,77,74,78,75,77,75,76,77,77,85,93,104,99,101,98,95,84,84,85,79,78,74,69,74,70,63,58,56,59,53,51,50,50,54,56,55,58,68,69,69,70,77,77,70,76,74,70,67,66,71,82,85,87,93,89,101,107,106,111,115,121,110,107,100,99,90,87,93,103,106,104,99,99,113,133,149,144,128,117,115,108,101,101,104,109,115,124,126,129,133,140,147,151,131,131,138,139,144,145,145,144,146,145,160,170,236,224,185,166,136,138,141,135,155,173,166,155,133,135,123,118,117,112,107,99,92,88,86,87,93,96,103,91,85,85,83,87,82,80,80,79,83,78,79,77,77,76,77,77,75,76,91,88,87,92,96,90,85,86,84,79,81],tin:[83,78,80,82,83,81,79,80,79,85,85,81,81,81,81,82,84,84,83,83,82,81,81,81,81,83,83,87,91,99,104,101,99,89,85,86,88,87,85,84,83,78,76,74,69,73,73,75,79,87,87,87,91,92,90,88,92,95,108,104,109,97,98,104,105,118,118,124,111,109,112,110,110,108,108,113,111,107,108,106,105,102,103,100,101,101,101,98,98,96,94,94,95,97,99,96,91,92,96,100,103,104,99,99,95,94,95,91,88,91,92,93,97,91,90,90,92,94,101,99,102,97,94,93,94,94,93,93,96,93,93,93,92,91,90,89,89,87,79,71,68,69,75,75,73,71,73,77,80,83,85,75,78,84,84,85,89,92,93,92,96,96,97,99,101,108,111,125,134,137,155,181,189,182,176,174,172,170,169,158,141,147,152,145,144,134,125,125,117,111,106,115,120,133,134,148,146,129,136,136,143,152,155,169,169,189,198,196,193,188,192,193,187,196,198,189,185,191,215,228,246,220,223,187,168,129,121,98,99,95,91,100,117,126,117,123,122,123,121,125,141,129,136,144,133,130,135,152,163,186,176,176,181,203,192,199,172,150,158,137,126,121,116,105,115,129,121,116,106,100,95,96,106,108,105,115,123,121,115,107,103,100,97,108,113,114,112,111,107,109,109,110,108,105,103,102,96,90,90,89,87,81,78,71,71,67,68,68,70,72,67,68,64,73,80,82,81,84,88,92,98,101,107,107,104,98,101,101,103,100,103,104,105,103,99,99,105,111,109,109,107,106,101,99,97,99,99,100,106,111,112,108,102,101,95,88,90,89,87,92,92,89,83,81,83,91,95,95,97,98,99,106,117,139,142,147,166,165,170,173,170,182,186,184,193,200,196,188,154,134,107,104,89,81,89,101,118,112,99,107,105,112,118,106,103,99,97,98,100,104,109,125,129,124,123,120,119,120,110,106,108,115,122,116,112,113,116,116,117,121,123,136,161,156,150,153,166,163,161,166,160,152,129],silver:[85,87,84,84,84,81,81,83,80,74,71,70,70,63,67,69,70,77,75,70,70,72,73,70,73,74,74,74,75,76,75,72,73,74,75,74,74,75,74,83,94,92,106,102,90,93,98,110,112,115,120,120,120,120,118,116,122,122,115,107,107,105,103,123,125,121,116,120,120,120,117,114,121,124,119,116,116,111,108,108,106,103,101,100,100,106,108,99,97,99,90,92,96,102,104,117,118,136,122,123,109,103,106,100,96,96,96,94,97,105,99,97,101,96,100,102,100,104,100,100,100,99,97,97,95,96,96,94,94,92,91,89,91,89,86,86,86,87,85,83,87,87,82,88,90,88,90,92,94,98,98,90,92,88,90,93,97,95,92,93,97,93,100,104,109,104,108,117,131,133,149,146,120,120,128,135,129,142,149,140,130,137,140,137,134,139,132,132,134,143,145,156,164,169,182,217,225,177,180,193,181,176,192,194,183,195,181,184,173,169,164,154,157,166,175,166,182,197,211,186,178,173,179,142,119,99,93,96,105,123,119,113,125,130,117,124,140,145,148,144,143,127,135,141,141,140,134,135,148,167,185,201,191,202,229,266,225,211,218,226,209,171,174,156,156,171,162,153,137,132,128,133,153,149,145,139,134,129,122,106,96,88,82,91,93,89,84,79,80,83,82,78,76,78,81,76,71,66,62,63,66,65,63,63,65,62,59,58,58,62,57,56,56,61,63,68,71,74,87,86,86,80,80,76,79,85,84,87,82,84,81,86,89,87,89,86,92,91,91,93,93,93,89,86,82,85,84,87,92,94,91,90,88,91,96,105,111,108,105,105,110,109,91,92,100,108,126,164,154,144,142,146,149,156,144,144,152,148,140,130,125,126,129,119,122,123,132,127,113,111,98,101,96,99,107,118,119,110,110,124,120,114,118,113,111,107,111,112,107,105,113,126,134,133,132,125,131,140,133,130,128,134,137,131,132,143,148,148,165,189,189,230,333,284,262,248,248,207,179,195,189,164,134],gold:[105,106,100,95,93,89,91,99,97,95,95,94,95,90,90,88,88,91,91,88,86,89,89,90,88,88,86,85,85,86,90,87,88,89,87,87,86,87,87,91,98,100,106,102,96,99,102,104,106,104,105,103,104,106,105,104,107,106,105,103,103,103,105,107,105,106,105,105,104,105,105,106,109,110,108,107,106,104,104,105,103,103,102,99,95,93,95,93,92,92,87,87,87,88,83,78,78,81,80,84,81,80,80,78,80,82,82,82,81,81,81,81,79,75,74,75,78,92,87,84,85,90,86,85,84,87,87,85,85,84,84,86,84,84,85,85,89,89,89,91,95,96,94,94,97,102,102,105,109,112,109,108,112,111,112,116,125,125,118,113,123,122,120,123,129,128,131,136,138,134,134,131,124,126,127,127,128,131,137,136,130,129,131,129,126,127,124,128,132,135,135,143,153,152,151,163,178,154,162,159,148,143,151,150,148,154,149,153,148,144,144,142,150,157,165,162,177,180,185,171,164,161,168,147,144,138,128,136,142,154,149,141,146,146,142,143,148,152,162,161,156,150,150,153,158,159,151,151,156,162,162,162,156,155,158,162,163,162,164,180,178,164,169,156,155,161,152,147,140,139,137,138,146,144,140,135,133,128,124,115,108,102,97,102,101,98,94,90,91,94,97,93,92,91,93,92,87,86,82,84,88,86,82,84,84,82,79,78,79,81,76,76,78,85,88,88,90,91,96,96,96,92,91,85,88,92,92,95,94,96,94,98,101,99,100,99,105,105,105,106,104,103,99,96,96,98,98,101,104,106,105,104,103,110,114,121,121,119,117,117,123,126,125,131,133,133,141,149,144,141,137,135,135,129,122,124,130,128,125,123,121,121,123,120,121,123,128,127,120,118,111,112,107,105,108,113,118,115,118,122,121,117,117,114,113,112,116,117,117,115,122,131,131,128,131,134,138,143,139,138,140,148,151,161,163,163,160,160,172,188,186,193,209,216,204,194,185,168,159,170,163,153,140],platinum:[106,109,104,99,101,98,97,99,92,85,84,83,81,76,79,78,77,74,74,69,70,73,74,72,70,75,74,72,75,78,82,77,78,78,78,80,80,80,79,83,87,87,93,91,84,86,88,91,93,95,97,97,97,99,102,102,104,104,103,103,104,105,106,114,111,112,111,109,111,106,106,105,107,108,106,104,103,101,101,103,100,98,98,95,92,93,97,94,99,109,105,108,107,106,98,91,94,97,100,103,97,88,94,92,90,86,87,88,89,91,93,90,90,90,88,89,94,107,111,112,112,132,121,126,132,140,140,143,146,142,144,147,149,143,138,140,142,134,122,103,104,98,97,104,106,106,114,120,118,122,115,119,121,125,126,127,133,143,140,129,133,134,137,137,138,142,146,153,158,155,163,157,142,140,138,143,141,138,139,136,136,136,135,133,132,133,131,134,135,136,140,141,146,147,146,152,173,160,164,162,153,137,148,138,139,144,144,149,149,146,146,139,142,151,153,155,162,202,200,192,194,188,172,132,107,80,73,73,82,90,93,100,97,104,99,105,108,111,116,118,127,123,128,136,128,121,118,118,121,127,126,126,131,132,127,128,126,124,123,125,120,105,109,99,101,111,111,106,98,96,94,96,107,107,103,103,107,109,104,98,98,95,94,101,98,95,95,90,94,93,95,93,95,94,96,93,87,81,78,78,80,77,74,75,75,72,67,66,65,66,60,59,59,65,69,71,75,72,80,83,79,73,73,71,75,79,76,76,74,75,75,79,79,76,78,77,84,85,83,81,80,79,75,73,74,77,79,75,77,79,82,87,82,81,85,88,97,93,94,97,104,102,81,81,85,89,95,103,100,96,100,113,120,132,128,131,131,121,116,108,104,109,111,101,106,112,112,103,102,102,93,97,94,98,106,108,113,102,104,112,113,103,101,98,97,94,95,98,97,94,95,98,106,102,101,98,100,103,100,97,98,101,101,98,100,127,141,135,143,160,153,183,232,199,188,184,179,153,142,155,154,138,120],gas:[126,100,82,80,80,81,78,76,81,96,121,121,96,79,78,78,78,72,72,79,99,108,110,117,78,74,79,91,98,96,108,122,144,148,136,130,113,101,131,141,129,116,121,132,132,117,130,134,133,154,124,114,107,105,108,91,82,83,87,95,84,89,87,91,92,91,81,87,92,99,114,151,162,241,157,117,117,129,127,103,93,119,151,189,161,106,90,96,105,103,102,115,131,140,139,106,96,101,101,110,97,98,98,84,91,86,95,79,85,81,83,100,104,106,106,128,116,123,106,105,107,117,122,131,153,181,164,180,202,196,212,335,294,197,179,177,142,124,103,97,71,80,77,79,75,77,101,113,115,105,97,100,115,132,129,150,169,239,178,155,169,164,140,137,126,125,120,161,157,136,135,141,154,149,139,125,118,145,136,145,134,132,148,149,133,146,154,192,252,258,194,235,157,135,124,127,110,109,110,122,84,102,126,110,108,130,114,120,119,113,95,94,92,102,106,106,118,125,137,146,161,179,155,113,105,91,90,77,70,61,53,47,52,52,46,43,41,56,52,76,82,75,61,57,60,69,67,63,58,52,58,67,73,67,66,71,72,77,75,69,67,62,56,56,48,45,40,36,46,47,57,56,57,67,72,69,70,71,82,92,91,89,87,85,91,94,94,112,125,159,129,122,120,119,104,101,102,97,106,88,77,75,75,69,77,75,77,76,74,65,58,54,65,57,50,56,57,78,85,86,92,92,78,112,102,88,90,96,96,91,91,88,91,88,92,85,119,82,84,87,88,93,90,94,95,105,133,127,99,88,97,88,88,82,81,77,91,82,95,81,74,70,66,64,65,60,65,87,73,86,99,97,101,192,95,96,106,118,138,146,183,194,175,128,149,159,165,218,267,245,226,268,229,162,150,155,91,66,64,60,60,61,72,73,75,85,77,72,92,50,43,47,62,74,61,59,66,65,62,89,121,123,119,97,88,85,89,81,82,88,104,116,205,96,82,74,78,84,77,74,79,80,81]};var pb=ct.market;var AS={53:2,54:4,55:1.5};var mb=Lf.copper.length,RS=(mb-1)*pb.monthDays;var QS=ct.contracts;var eE=ct.voyage.hold;var bb=Il.flatMap(i=>vf[i].cost.slice(0,1).map(e=>({thing:{kind:"part",id:i},cr:e}))),tE=[...bb,...Object.keys(Ru).filter(i=>So[i].tier>1||i==="fuel").map(i=>({thing:{kind:"item",id:i,n:1},cr:Ru[i]})),...ls.filter(i=>Au[i].n===1).map(i=>({thing:{kind:"machine",id:i,n:1},cr:Au[i].cr}))];var yE=Rf();var zu={w:5,h:1.8};var Ul=(i,e,t,n,r,s,o=4)=>{i.fillStyle=e,i.beginPath(),i.roundRect(t,n,r,s,o),i.fill()};var Df={w:1560,h:540},Bu={w:5.2,h:1.8};function Nf(i,e,t,n){i.width=Df.w,i.height=Df.h;let r=i.getContext("2d");if(!r)return;let s=240,o=250,a=(l,c,h,u,d,f=600)=>{r.font=`${f} ${u}px 'Work Sans', system-ui, sans-serif`,r.fillStyle=d,r.fillText(l,c,h,s-40)};r.textAlign="center",r.textBaseline="middle",[...Tf,null].forEach((l,c)=>{let h=10+c%6*260,u=10+Math.floor(c/6)*270,d=h+s/2,f=l?e.includes(l):t,m=l?Af(l):"Flying school";if(!f)return Ul(r,"rgba(12,16,26,.55)",h,u,s,o,6),r.strokeStyle="#66708a",r.lineWidth=3,r.setLineDash([10,9]),r.strokeRect(h+6,u+6,s-12,o-12),r.setLineDash([]),a(m,d,u+o/2,28,"#8a94ad");vb(r,h,u,s,o,"#f3ecd9"),r.strokeStyle=l?us(l)?"#c8702a":"#2f86a8":"#c8a040",r.lineWidth=4,r.strokeRect(h+17,u+17,s-34,o-34);let g=l&&n.get(l);if(g){Ul(r,"#141a28",h+28,u+28,s-56,122,4);let x=us(l)?118:184;r.drawImage(g,d-x/2,u+89-(us(l)?59:57.5),x,us(l)?118:115)}else a("\u2605",d,u+90,90,"#94464a",700);a(m,d,u+178,30,"#24333f",700),a(l?"Licence":"Diploma",d,u+212,22,"#35597a")})}function vb(i,e,t,n,r,s){i.shadowColor="rgba(0,0,0,.45)",i.shadowBlur=12,i.shadowOffsetY=5,Ul(i,"#8a6428",e,t,n,r,5),i.shadowColor="transparent",Ul(i,s,e+9,t+9,n-18,r-18,2)}var Et=Math.PI*2*Me.r,zt=$e.z1+Me.wall,Bt=zt+Me.wide,yt=(zt+Bt)/2,In=i=>i-Et*Math.floor(i/Et+.5),St=(i,e,t)=>({x:i.s+e,z:i.side==="near"?$e.z1-t:Bt+Me.wall+t}),wo=(i,e,t)=>({x:e,z:i==="near"?zt+t:Bt-t}),hs=i=>i==="near"?-1:1,Eo=(i,e,t,n)=>({x0:i-t,x1:i+t,z0:e-n,z1:e+n}),Uf={chair:.55,sofa:.95,bench:.55};function Hu(i){if((i.y??0)>.5)return null;let e=(t,n,r)=>t==="left"||t==="right"?{hx:r/2,hz:n/2}:{hx:n/2,hz:r/2};switch(i.kind){case"counter":return{hx:i.w/2+.06,hz:(i.d??.8)/2+.06};case"box":return i.soft?null:{hx:i.w/2,hz:i.d/2};case"bed":return{hx:i.w/2,hz:i.d/2};case"table":return{r:i.r};case"stool":return{r:.2};case"chair":return e(i.face,.55,Uf.chair);case"sofa":case"bench":return e(i.face,i.w??2,Uf[i.kind]);case"plant":return{r:.3};case"lamp":return{r:.18};case"crate":return{hx:.47,hz:.47};case"shelf":return e(i.face,i.w,.5);case"stall":return{hx:i.w/2,hz:.75};case"cyl":return{r:i.r};case"tree":return{r:1};case"rug":case"ores":case"ball":case"crop":case"ring":return null}}var Cn={u:0,v:5.4,r:1.15},Gu=Il.map((i,e)=>({part:i,u:-7.35,v:1.8+e*1.62})),Vu=Object.keys(Iu).map((i,e)=>({part:i,u:7.2,v:1.5+e*2.1})),Of={u:-2.4,v:7.4},Ol={u:0,v:10.1},zl={w:1.36,h:1.68,gap:.12,y:[3.05,1.25],card:{u:-6.42,v:6.8,dir:-1,row:4},job:{u:6.42,v:2.1,dir:1,row:2}},_b=(i,e)=>{let t=zl,n=t[i];return{u:n.u,v:n.v+n.dir*(t.w/2+e%n.row*(t.w+t.gap)),y:t.y[Math.floor(e/n.row)]}},Mb={card:ct.contracts.needs.length,job:ct.contracts.most},Sb=[{ship:"lander",u:-3.6,v:5.2},{ship:"her",u:3.6,v:5.2}],Ff={u:0,v:6.6};function zf(i,e){let t=[],n=[];for(let r of i){let s=Hu(r),o=e(r);s&&("r"in s?n.push({...o,r:s.r}):t.push(Eo(o.x,o.z,s.hx,s.hz)))}return{rects:t,posts:n}}var Wu=[{s:0,side:"near",zone:"bay"},...an.map(i=>({s:i.s,side:i.side,zone:i.id}))];function Eb(){let i=[],e=Et/2;for(let s of["near","far"]){let o=s==="near"?zt-Me.wall/2:Bt+Me.wall/2,a=-e-12;for(let l of[...Wu.filter(c=>c.side===s).map(c=>c.s).sort((c,h)=>c-h),1/0]){let c=Math.min(l-Me.door/2,e+12);i.push({x0:a,x1:c,z0:o-Me.wall/2,z1:o+Me.wall/2}),a=l+Me.door/2}}let t=zf(rs,s=>wo(s.side,s.u,s.v)),n=[],r=(s,o,a,l,c,h,u)=>{let d=wo(o,a,0);n.push({thing:s,lo:[a-l/2,c,d.z-.12],hi:[a+l/2,h,d.z+.12],reach:u})};for(let s of Hi)r({kind:"map"},s.side,s.s,3.2,.7,2.7,5);return{id:"street",name:"The street",s:null,floor:{x0:-e,x1:e,z0:zt,z1:Bt},rects:[...i,...t.rects],posts:t.posts,gates:[],targets:n}}function wb(i,e){let n=St(i,-i.w/2,0),r=St(i,i.w/2,i.d),s={x0:n.x,x1:r.x,z0:Math.min(n.z,r.z),z1:Math.max(n.z,r.z)},o=zf(i.things,m=>St(i,m.u,m.v)),a=[],c=[i.side==="near"?{x0:n.x-2,x1:r.x+2,z0:s.z0-2,z1:s.z0}:{x0:n.x-2,x1:r.x+2,z0:s.z1,z1:s.z1+2},{x0:s.x0-2,x1:s.x0,z0:s.z0,z1:s.z1},{x0:s.x1,x1:s.x1+2,z0:s.z0,z1:s.z1},...o.rects],h=o.posts,u=[],d=(m,g,x,p,y,v,b,A)=>{let w=St(i,g,x);a.push({thing:m,lo:[w.x-p,v,w.z-y],hi:[w.x+p,b,w.z+y],reach:A})};if(i.homes)for(let m of zi.filter(g=>g.hall===i.id)){let{q:g,v:x}=ns(m),p=g*Vt.half,y=St(i,p,x);m.who&&e.has(m.who)?d({kind:"keep",who:m.who},g*(Vt.half+4.2),x+1.5,.3,.3,.75,1.3,4):(u.push(Eo(y.x,y.z,.1,Vt.door/2)),d({kind:"door",n:zi.indexOf(m)},p,x,.12,Vt.door/2,0,2.3,3))}if(i.id==="gardens"&&d({kind:"basket"},0,9.3,1.1,.45,.6,1.3,4),i.id==="store"&&d({kind:"shelves"},-4.6,4,1.8,.5,.6,1.7,4.5),i.id==="school"&&d({kind:"class"},1.8,10.8,3.8,.2,1,2.9,5),i.id==="machine"&&d({kind:"wants"},0,4.6,2.3,.5,.6,1.7,4.5),i.id==="council"&&d({kind:"laws"},4.6,10.8,2.3,.2,.9,3.3,5),i.id==="library")for(let m of vr)d({kind:"cases"},6.3,m,.5,.65,.6,1.7,4);if(i.id==="library"){for(let g of[-4.6,4.6])d({kind:"books"},g,10.6,2.1,.35,.3,2.4,4);d({kind:"survey"},Ol.u,Ol.v,1.6,.6,0,2.4,4);let m=St(i,Ol.u,Ol.v);c.push(Eo(m.x,m.z,1.6,.6)),d({kind:"books"},-6.6,5.4,.35,4.3,.3,2.4,3)}if(i.id==="theatre"&&d({kind:"stage"},0,12.1,5.6,1.7,0,4.5,14),i.id==="baths"&&d({kind:"pool"},0,7.6,4.2,3.7,0,.6,9),i.id==="trade"){d({kind:"desk"},Of.u,Of.v,1.1,.5,.3,2.3,4.5),d({kind:"counter"},1.15,7.9,2.35,1,.6,2,4.5);for(let m of["card","job"])for(let g=0;g<Mb[m];g++){let x=_b(m,g);d(m==="card"?{kind:m,slot:g}:{kind:m,n:g},x.u,x.v,.06,zl.w/2,x.y-zl.h/2,x.y+zl.h/2,7)}}if(i.id==="simulator"){h.push({...St(i,Ff.u,Ff.v),r:.55});for(let m of Sb){d({kind:"seat",ship:m.ship},m.u,m.v,.75,.75,.1,2,5),h.push({...St(i,m.u,m.v),r:.7});for(let g=-.9;g<=.91;g+=.3)h.push({...St(i,m.u+Math.sin(g)*2.4,m.v+Math.cos(g)*2.4),r:.3})}}if(i.id==="workshop"){d({kind:"smith"},0,9.7,2.7,1,.5,2,4.5),h.push({...St(i,Cn.u,Cn.v),r:Cn.r});for(let m of Gu){d({kind:"part",part:m.part},m.u,m.v,.8,.8,.2,2.2,5);let g=St(i,m.u,m.v);c.push(Eo(g.x,g.z,.8,.75))}for(let m of Vu){d({kind:"her",part:m.part},m.u,m.v,.95,.95,.2,2.5,5);let g=St(i,m.u,m.v);c.push(Eo(g.x,g.z,.95,.95))}}let f=i.id==="room"&&i.things.find(m=>m.kind==="bed");return f&&f.kind==="bed"&&d({kind:"bed"},f.u,f.v,f.w/2,f.d/2,0,1,4),{id:i.id,name:i.name,s:i.s,floor:s,rects:c,posts:h,gates:u,targets:a}}function Bf(i,e=new Set,t=!1){let r=$e.x,s={street:Eb(),bay:o(i)};function o(a){let l=[{x0:-r-3,x1:-r,z0:$e.z0-3,z1:$e.z1},{x0:r,x1:r+3,z0:$e.z0-3,z1:$e.z1},{x0:-r-3,x1:mn.x-gn.half,z0:gn.z1-3,z1:$e.z0},{x0:mn.x+gn.half,x1:r+3,z0:gn.z1-3,z1:$e.z0},{x0:mn.x-gn.half-3,x1:mn.x+gn.half+3,z0:gn.z1-3,z1:gn.z1}],c=t?[]:[{x0:mn.x-gn.half,x1:mn.x+gn.half,z0:gn.z1,z1:mn.z+Mr.deep/2-.3}];return{id:"bay",name:"The bay",s:0,floor:{x0:-r,x1:r,z0:$e.z0,z1:$e.z1},rects:[...l,...a.rects],posts:a.posts,gates:c,targets:a.targets}}for(let a of an)s[a.id]=wb(a,e);return{zones:s}}function Bl(i,e){if(e.z>zt-Me.wall/2&&e.z<Bt+Me.wall/2)return i.zones.street;let t=e.z<yt;for(let n of Wu){let r=i.zones[n.zone];if(n.side==="near"===t&&e.x>r.floor.x0-.6&&e.x<r.floor.x1+.6)return r}return i.zones.street}function Fl(i,e,t,n){let r=!1;for(let s of n){let o=i.x-s.x,a=i.z-s.z,l=Math.hypot(o,a),c=s.r+e;l>=c||(r=!0,i.x=s.x+(l>1e-6?o/l:1)*c,i.z=s.z+(l>1e-6?a/l:0)*c)}for(let s of t){if(i.x<=s.x0-e||i.x>=s.x1+e||i.z<=s.z0-e||i.z>=s.z1+e)continue;r=!0;let o=i.x-s.x0+e,a=s.x1+e-i.x,l=i.z-s.z0+e,c=s.z1+e-i.z,h=Math.min(o,a,l,c);h===o?i.x=s.x0-e:h===a?i.x=s.x1+e:h===l?i.z=s.z0-e:i.z=s.z1+e}return r}function Hf(i,e,t,n,r=.35,s=!0,o=[]){let a=Math.max(1,Math.ceil(Math.hypot(t,n)/(r/2))),l=i.zones.street;for(let c=0;c<a;c++){e.x+=t/a,e.z+=n/a;let h=Bl(i,e);for(let u=0;u<3;u++){let d=o.length>0&&Fl(e,r,[],o);if((h===l||e.z>zt-Me.wall-r-1&&e.z<Bt+Me.wall+r+1)&&(d=Fl(e,r,l.rects,l.posts)||d),h!==l&&(d=Fl(e,r,h.rects,h.posts)||d),s&&h.gates.length&&(d=Fl(e,r,h.gates,[])||d),!d)break}e.x=In(e.x)}}function Gf(i,e,t={a:0,x:0,y:0}){let r=Bl(i,e).s,s=0;if(r===null){let o=Math.max(zt-e.z,e.z-Bt),a=o>-.5?Wu.find(l=>l.side==="near"==e.z<yt&&Math.abs(e.x-l.s)<Me.door/2+.01):void 0;s=1,r=e.x,a&&(r=a.s,s=Math.min(1,Math.max(0,(Me.wall/2-o)/.7)))}return cn(r,e.x-r,s,t)}function cn(i,e,t,n={a:0,x:0,y:0}){let r=(i+e*t)/Me.r,s=e*(1-t);return n.a=r,n.x=Math.sin(r)*Me.r+Math.cos(r)*s,n.y=Me.r-Math.cos(r)*Me.r+Math.sin(r)*s,n}var Xu=[{name:"Bay",s:0,side:"near",colour:13148224},...an.filter(i=>!i.homes).map(i=>({name:i.name,s:i.s,side:i.side,colour:i.colour}))];function Vf(i,e){return Xu.map(t=>({name:t.name,m:Math.round(((t.s-i)*e%Et+Et)%Et)})).filter(t=>t.m<=Et/2+10).sort((t,n)=>t.m-n.m).slice(0,3)}var Hl=12894909,Zf=6713470,Wf=9146521,ft=3817804,Jn=9081502,Xf=11844033,ps=16767392,Mi=13148224,qf=8385535,Tb=new Ae,Pn=new P,Bn=new P,Gl=new Re,fs=class{constructor(e,t=.6){this.s=e;this.dim=t}parts={matte:[],metal:[],glow:[],shade:[]};lamps=[];lamp(e,t,n,r,s){this.lamps.push({x:e,y:t,z:n,c:new Re(r),power:s})}add(e,t,n={}){let r=e.index?e.toNonIndexed():e;r===e&&(r=e.clone()),e.dispose(),n.m&&r.applyMatrix4(n.m);let s=r.attributes.position.count;n.kind!=="shade"&&r.deleteAttribute("uv");let o=new Float32Array(s*3);Gl.setHex(t);for(let a=0;a<s;a++)o.set([Gl.r,Gl.g,Gl.b],a*3);r.setAttribute("color",new pt(o,3)),n.plain&&(r.userData.plain=!0),this.parts[n.kind??"matte"].push(r)}box(e,t,n,r,s,o,a,l={}){let c=l.cell??.8,h=f=>Math.max(1,Math.min(60,Math.ceil(f/c-.01))),u=new Pt(e,t,n,h(e),h(t),h(n)),d=new Ae;l.ry&&d.makeRotationY(l.ry),d.setPosition(r,s,o),this.add(u,a,{...l,m:l.m?d.premultiply(l.m):d})}cyl(e,t,n,r,s,o,a,l={}){let c=new Ae().setPosition(r,s,o);this.add(new kt(e,t,n,16),a,{...l,m:l.m?c.premultiply(l.m):c})}shade(e,t,n,r,s=.012){this.add(new sn(e,t).applyMatrix4(Tb.makeRotationX(-Math.PI/2)),0,{kind:"shade",m:new Ae().setPosition(n,s,r)})}build(e,t){for(let n of Object.keys(this.parts)){let r=this.parts[n];if(!r.length)continue;for(let a of r)this.finish(a,n);let s=Lt(r);for(let a of r)a.dispose();let o=new Ze(s,e[n]);o.matrixAutoUpdate=!1,n==="shade"&&(o.renderOrder=1),t.add(o),r.length=0}}finish(e,t){let n=e.attributes.position,r=e.attributes.normal,s=e.attributes.color,o=this.lamps;for(let a=0;a<n.count;a++){if(Pn.fromBufferAttribute(n,a),Bn.fromBufferAttribute(r,a),(t==="matte"||t==="metal")&&!e.userData.plain){let u=this.dim,d=this.dim,f=this.dim*1.04;for(let g of o){let x=g.x-Pn.x,p=g.y-Pn.y,y=g.z-Pn.z,v=x*x+p*p+y*y;if(v>90)continue;let b=g.power*(.25+.75*Math.max(0,(x*Bn.x+p*Bn.y+y*Bn.z)/Math.sqrt(v+.01)))/(v+2.2);u+=g.c.r*b,d+=g.c.g*b,f+=g.c.b*b}Bn.y<-.5&&(u*=1.35,d*=1.35,f*=1.35);let m=Math.abs(Bn.y)<.5?.82+.18*Math.min(1,Math.max(0,Pn.y)/.7):1;s.setXYZ(a,s.getX(a)*Math.min(2,u)*m,s.getY(a)*Math.min(2,d)*m,s.getZ(a)*Math.min(2,f)*m)}let l=this.s===null?cn(Pn.x,0,1):cn(this.s,Pn.x-this.s,0),c=Math.cos(l.a),h=Math.sin(l.a);n.setXYZ(a,l.x-h*Pn.y,l.y+c*Pn.y,Pn.z),r.setXYZ(a,Bn.x*c-Bn.y*h,Bn.x*h+Bn.y*c,Bn.z)}}},Ab=(i,e)=>{let t=e==="left"?-1:e==="right"?1:0,n=e==="in"?i:e==="out"?-i:0;return Math.atan2(t,n)};function Yf(i,e,t,n,r){let{x:s,z:o}=t,a=e.y??0,l=e.c??Jn,c=Hu(e),h={cell:.5};c&&a===0&&("r"in c?i.shade(c.r*2.9,c.r*2.9,s,o):i.shade(c.hx*2+.7,c.hz*2+.7,s,o));let u="face"in e?new Ae().makeRotationY(Ab(n,e.face)).setPosition(s,a,o):void 0;switch(e.kind){case"counter":{let d=e.h??1,f=e.d??.8;i.box(e.w-.1,.12,f-.12,s,.06,o,ft,h),i.box(e.w,d-.12,f,s,d/2+.06,o,l,h);let m=Math.max(2,Math.round(e.w/1.1));for(let g=0;g<m;g++)i.box(e.w/m-.12,d-.42,.03,s-e.w/2+(g+.5)*e.w/m,d/2+.06,o-n*(f/2+.012),new Re(l).multiplyScalar(.78).getHex(),h);i.box(e.w+.2,.08,f+.2,s,d+.04,o,e.top??ft,h);break}case"box":i.box(e.w,e.h,e.d,s,a+e.h/2,o,l,{cell:.7,kind:e.glow?"glow":"matte"});break;case"table":{let d=e.h??.78;if(i.cyl(e.r,e.r,.06,s,d,o,l),i.cyl(.06,.07,d,s,d/2,o,Jn,{kind:"metal"}),i.cyl(.12,.3,.05,s,.03,o,Jn,{kind:"metal"}),d>.6){for(let f of[.6,3.6])i.cyl(.04,.035,.11,s+Math.cos(f)*e.r*.55,d+.085,o+Math.sin(f)*e.r*.55,f<1?15249504:14672872);i.cyl(.05,.06,.09,s,d+.07,o,ps,{kind:"glow"})}break}case"stool":i.cyl(.2,.18,.1,s,.74,o,l),i.cyl(.035,.035,.7,s,.36,o,Jn,{kind:"metal"}),i.cyl(.16,.19,.04,s,.02,o,Jn,{kind:"metal"});break;case"chair":case"sofa":case"bench":{let d=e.kind==="chair"?.5:e.w??2,f=e.kind==="sofa"?.9:.5,m=u;if(e.kind==="bench"){for(let g=-1;g<=1;g++)i.box(d,.05,.13,0,.45,g*.16,l,{m,cell:.6});for(let g=0;g<2;g++)i.box(d,.13,.04,0,.66+g*.18,-.25,l,{m,cell:.6});for(let g of[-1,1])i.box(.07,.43,.46,g*(d/2-.2),.21,0,ft,{m}),i.box(.06,.5,.05,g*(d/2-.2),.65,-.28,ft,{m})}else if(i.box(d,e.kind==="sofa"?.32:.08,f,0,e.kind==="sofa"?.28:.43,0,l,{m}),i.box(d,.5,.12,0,.7,-f/2+.06,l,{m}),e.kind==="sofa"){for(let g of[-1,1])i.box(.16,.5,f,g*(d/2+.05),.37,0,l,{m});for(let g=1;g<d;g++)i.box(.02,.33,f-.1,-d/2+g*(d/Math.round(d)),.285,.06,ft,{m})}else for(let g of[-1,1])for(let x of[-1,1])i.box(.04,.42,.04,g*.21,.21,x*.21,ft,{m});break}case"bed":i.box(e.w,.3,e.d,s,.25,o,13225686),i.box(e.w-.06,.2,e.d-.06,s,.5,o,15659509),i.box(e.w,.12,e.d*.66,s,.57,o-n*e.d*.16,l),i.box(e.w*.7,.14,.38,s,.65,o+n*(e.d/2-.3),16777215),i.box(e.w+.08,.9,.08,s,.5,o+n*(e.d/2+.02),ft);break;case"plant":{let d=e.tall?1.55:1,f=[5016138,6792530,3962192];i.cyl(.29,.22,.5,s,.25,o,12159582),i.cyl(.25,.25,.04,s,.49,o,3811872),e.tall&&i.cyl(.035,.05,.9,s,.9,o,6965808);for(let m=0;m<13;m++){let g=m*2.4+r(),x=.25+m%4*.2,p=.62+r()*.3,y=new Ae().makeRotationFromEuler(new Gt(0,-g,0)).multiply(new Ae().makeRotationZ(-x)).multiply(new Ae().makeTranslation(0,p/2,0));y.premultiply(new Ae().makeTranslation(s+Math.cos(g)*.05,e.tall?.95+m%3*.2:.48,o+Math.sin(g)*.05)),i.add(new hi(.085,p*(.8+.2*d),4).scale(1,1,.35),f[m%3],{m:y})}break}case"crate":i.box(.88,.88,.88,s,a+.45,o,l,h);for(let d of[-.38,.38])i.box(.08,.93,.93,s+d,a+.46,o,ft);i.box(.3,.16,.92,s,a+.55,o,15134195);break;case"shelf":{let d=u,f=2.2,m=e.w;i.box(m,f,.04,0,f/2,-.23,Zf,{m:d});for(let p=0;p<=4;p++)i.box(m,.05,.48,0,.1+p*.52,0,Jn,{m:d});for(let p=0;p<=Math.round(m/1.6);p++)i.box(.06,f,.5,-m/2+p*m/Math.round(m/1.6),f/2,0,ft,{m:d});let g={crates:[12084268,6258069,9075260,6122309],bottles:[8385535,16751194,8052618,15249504],tools:[Mi,Jn,12084268,3496314],medicine:[16777215,8374464,16747130,15134195],books:[9717322,3496314,6122309,11567162]}[e.goods],x=e.goods==="crates"?.42:e.goods==="tools"?.34:e.goods==="medicine"?.22:.12;for(let p=0;p<4;p++)for(let y=-m/2+x/2+.08;y<m/2-x/2-.04;y+=x*(1.12+r()*.7)){let v=g[Math.floor(r()*4)],b=.125+p*.52,A=e.goods==="tools"?.12+r()*.22:.26+r()*.12;e.goods==="bottles"?(i.cyl(.045,.05,A*.8,0,0,0,v,{m:new Ae().makeTranslation(y,b+A*.4,.05).premultiply(d),kind:r()<.35?"glow":"matte"}),i.cyl(.018,.02,A*.35,0,0,0,v,{m:new Ae().makeTranslation(y,b+A*.95,.05).premultiply(d)})):i.box(x*(.8+r()*.18),A,e.goods==="books"?.24:.36,y,b+A/2,.02,v,{m:d})}break}case"ball":{let d=new Xt(e.r,e.look==="rough"?0:2);e.look==="flat"&&d.scale(1,1,.08),i.add(d,l,{m:new Ae().makeTranslation(s,a,o),kind:e.look==="flat"?"glow":"matte"});break}case"cyl":i.cyl(e.r,e.r,e.h,s,a+e.h/2,o,l,{kind:e.glow?"glow":"metal"});break;case"crop":Ib(i,e,s,a,o,r);break;case"tree":i.cyl(.9,1,.6,s,.3,o,9067066),i.cyl(.85,.85,.02,s,.61,o,3811872);break;case"ring":{let d=new Ae().makeTranslation(s,a,o);i.add(new di(e.r,.13,8,40).rotateX(1.25),l,{m:d,kind:"glow"});for(let f=0;f<3;f++)i.add(new Pt(e.r*2,.04,.04).rotateY(f*1.05).rotateX(-.32),l,{m:d,kind:"glow"});break}case"rug":i.box(e.w,.02,e.d,s,.012,o,l),i.box(e.w-.4,.024,e.d-.4,s,.013,o,new Re(l).lerp(new Re(16777215),.18).getHex());break;case"ores":{let d=[12611658,14715466,16765514,15265522,10134704,6982336];i.box(e.w,.05,.6,s,1.1,o,ft);for(let f=0;f<12;f++){let m=.09+r()*.06,g=new Ae().makeRotationY(r()*6).setPosition(s-e.w/2+.16+f%6*(e.w-.32)/5,1.12+m*.7,o+(f>5?.15:-.14));i.add(new Xt(m,0),d[f%6],{m:g,kind:f%2?"metal":"matte"})}break}case"lamp":i.cyl(.03,.03,1.5,s,.75,o,ft,{kind:"metal"}),i.cyl(.16,.18,.04,s,.02,o,ft),i.cyl(.13,.2,.28,s,1.6,o,ps,{kind:"glow"});break;case"stall":{let d=e.w;i.box(d,.92,.7,s,.46,o+n*.35,9067066,h),i.box(d+.12,.07,.86,s,.95,o+n*.35,Mi,h);for(let g of[-1,1])for(let x of[-.7,.72])i.box(.08,2.5,.08,s+g*(d/2-.04),1.25,o+n*x,ft);let f=Math.round(d/.42),m=new Ae().makeRotationX(n*.22).setPosition(s,2.56,o+n*.15);for(let g=0;g<f;g++)i.box(d/f+.03,.05,2,-d/2+(g+.5)*d/f,0,0,g%2?15788760:l,{m});if(i.box(d-.3,.05,.12,s,2.38,o,ps,{kind:"glow"}),i.box(d-.2,.5,.05,s,.46,o+n*.71,new Re(l).multiplyScalar(.8).getHex()),e.goods==="fruit")for(let g=0;g<4;g++){let x=s-d/2+(g+.5)*d/4,p=[14240314,15769648,8042570,15257664][g];i.box(d/4-.1,.12,.6,x,1.04,o+n*.36,Rb,h);for(let y=0;y<9;y++)i.add(new Xt(.075,1),p,{m:new Ae().makeTranslation(x-.17+y%3*.17,1.14+(y===4?.06:0),o+n*(.18+Math.floor(y/3)*.17))})}else{for(let g=0;g<2;g++)i.cyl(.24,.2,.3,s-.5+g*.9,1.13,o+n*.34,Jn,{kind:"metal"});for(let g=0;g<4;g++)i.cyl(.11,.07,.09,s-1.35+g*.16+(g>1?2.1:0),1.03,o+n*.55,[15788760,9717322][g%2])}break}}}var Rb=11040840;function Cb(i,e,t){let n=yi(19),r=(s,o,a)=>new Ae().makeTranslation(e+s,o,t+a);i.cyl(.1,.19,2.1,e,1.6,t,5914672);for(let[s,o]of[[.4,1],[2.4,1.1],[4.4,.9]])i.add(new kt(.05,.09,o,6).translate(0,o/2,0).rotateZ(.8).rotateY(s),5914672,{m:r(0,2.3,0)});for(let s=0;s<26;s++){let o=s*2.4,a=Math.sqrt(s/26)*1.35;i.add(new Xt(.4+n()*.2,1).scale(1,.8,1),[5016138,6792530,3962192][s%3],{m:r(Math.cos(o)*a,3.4-a*.35+s%4*.22,Math.sin(o)*a)})}}function Ib(i,e,t,n,r,s){let o={cabbage:[.5,8042586,0],tomato:[.42,3962192,1],beans:[.4,6792530,1.7],corn:[.4,8034874,1.6],melon:[.6,5016138,0]}[e.sort],a=Math.floor(e.w/o[0]),l=Math.max(1,Math.floor(e.d/.45));for(let c=0;c<a;c++)for(let h=0;h<l;h++){let u=t-e.w/2+(c+.5)*e.w/a,d=r-e.d/2+(h+.5)*e.d/l,f=(m,g,x)=>i.add(m,g,{m:new Ae().makeRotationY(s()*6).setPosition(u,n+x,d)});if(e.sort==="cabbage")f(new Xt(.2,1).scale(1,.75,1),o[1],.12);else if(e.sort==="melon")f(new Xt(.17,1).scale(1.3,1,1),14725200,.15),f(new hi(.24,.16,5),o[1],.06);else{let m=o[2]*(.85+s()*.3);if(f(new hi(.2,m,5),o[1],m/2),e.sort!=="beans")for(let g=0;g<3;g++)i.add(new Xt(.06,0),e.sort==="corn"?15257664:14240314,{m:new Ae().makeTranslation(u+Math.cos(g*2.1+c)*.15,n+.3+g*m*.2,d+Math.sin(g*2.1+c)*.15)})}}}function ql(i,e,t){let n=document.createElement("canvas"),r=n.getContext("2d");n.width=i,n.height=e,r&&t(r);let s=new qn(n);return s.colorSpace=At,s.anisotropy=8,s}var Wl="'Work Sans', system-ui, sans-serif",$f=i=>`#${i.toString(16).padStart(6,"0")}`;function Vl(i,e){return ql(512,112,t=>{t.fillStyle="#10151f",t.fillRect(0,0,512,112),t.fillStyle=$f(e),t.fillRect(0,100,512,12),t.fillStyle="#ffe2ae",t.font=`700 66px ${Wl}`,t.textAlign="center",t.textBaseline="middle",t.fillText(i,256,52,480)})}function Pb(i){return ql(1024,640,e=>{let s=(l,c)=>{let h=-(l-i)/Me.r+Math.PI/2;return[512+Math.cos(h)*c*-1,320+Math.sin(h)*c]};e.fillStyle="#0e1420",e.fillRect(0,0,1024,640),e.strokeStyle="#39445c",e.lineWidth=50,e.beginPath(),e.arc(512,320,238,0,7),e.stroke(),e.strokeStyle="#566380",e.lineWidth=2;for(let l of[213,263])e.beginPath(),e.arc(512,320,l,0,7),e.stroke();e.textBaseline="middle";for(let l of Xu){let c=l.side==="near",[h,u]=s(l.s,c?192:284),[d,f]=s(l.s,c?162:300);e.fillStyle=$f(l.colour),e.beginPath(),e.arc(h,u,17,0,7),e.fill(),e.fillStyle="#e6edf3",e.font=`700 27px ${Wl}`,e.textAlign=c?"center":d<492?"right":d>532?"left":"center",e.fillText(l.name,d,c?f-(f>320?8:-8):f)}let[o,a]=s(i,238);e.fillStyle="#7ff3ff",e.beginPath(),e.arc(o,a,15,0,7),e.fill(),e.font=`700 26px ${Wl}`,e.textAlign="center",e.fillText("You are here",512,314),e.strokeStyle="#7ff3ff",e.lineWidth=3,e.beginPath(),e.moveTo(512,340),e.lineTo(o,a-20),e.stroke()})}function kb(i,e){let t=Vf(i,e);return ql(768,200,n=>{n.fillStyle="#10151f",n.fillRect(0,0,768,200),n.fillStyle="#ffd27a",n.beginPath(),n.moveTo(60,30),n.lineTo(105,90),n.lineTo(75,90),n.lineTo(75,165),n.lineTo(45,165),n.lineTo(45,90),n.lineTo(15,90),n.fill(),n.textBaseline="middle",t.forEach((r,s)=>{n.textAlign="left",n.fillStyle=s?"#c4cbd8":"#ffffff",n.font=`700 50px ${Wl}`,n.fillText(r.name,140,40+s*60,400),n.textAlign="right",n.fillStyle="#8f9ab0",n.fillText(`${r.m} m`,745,40+s*60)})})}function qu(i,e,t,n,r,s,o,a,l,c=1.05){let h=(d,f,m,g)=>{if(!(f-d<.001))for(let[x,p,y]of[[m,Math.min(g,c),l],[Math.max(m,c),g,a]])p-x>.001&&i.box(f-d,p-x,s,(d+f)/2,(x+p)/2,r,y)},u=e;for(let d of[...o].sort((f,m)=>f.x0-m.x0)){if(d.x1<=e||d.x0>=t)continue;let f=Math.max(e,d.x0),m=Math.min(t,d.x1);h(u,f,0,n),h(f,m,0,d.y0),h(f,m,d.y1,n),u=m}h(u,t,0,n)}var ds={w:3.4,y0:1.05,y1:2.85};function Yu(){let i=[];for(let t of["near","far"])for(let n=0;n<48;n++){let r=In((n+.5)*Et/48),s=(o,a)=>Math.abs(In(r-o))>a+ds.w/2+.3;t==="near"&&!s(0,$e.x+.8)||an.every(o=>o.side!==t||s(o.s,o.w/2+.3))&&(!Hi.every(o=>o.side!==t||s(o.s,1.8))||!rs.every(o=>o.kind!=="stall"||o.side!==t||s(o.u,o.w/2))||i.push({s:r,side:t}))}return i}var Kf=24,Xl=class{root=new mt;stretches=[];rooms=new Map;sky=new mt;holo=new mt;prices;wall=document.createElement("canvas");wallMap=new qn(this.wall);licences=new qn(document.createElement("canvas"));ships=new Map;hung="";soft;mats;leaves=[];trees={};stones=new mt;constructor(){let e=this.soft=ql(64,64,u=>{let d=u.createRadialGradient(32,32,4,32,32,32);d.addColorStop(0,"rgba(0,0,0,.62)"),d.addColorStop(.55,"rgba(0,0,0,.4)"),d.addColorStop(1,"rgba(0,0,0,0)"),u.fillStyle=d,u.fillRect(0,0,64,64)});this.mats={matte:new Yr({vertexColors:!0}),metal:new fi({vertexColors:!0,metalness:.45,roughness:.42}),glow:new rn({vertexColors:!0}),shade:new rn({map:e,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1})},this.street();for(let u of an)this.room(u);let t=document.createElement("canvas");t.width=1024,t.height=190,this.prices={canvas:t,map:new qn(t)},this.prices.map.colorSpace=At,this.prices.map.anisotropy=8;let n=an.find(u=>u.id==="trade"),r=St(n,0,n.d-.04);this.plane(this.rooms.get("trade").g,this.prices.map,7.6,1.41,r.x,3.05,r.z,Math.PI,n.s);let s=an.find(u=>u.id==="workshop"),o=St(s,Cn.u,Cn.v),a=cn(s.s,o.x-s.s,0);this.holo.position.set(a.x-Math.sin(a.a)*.62,a.y+Math.cos(a.a)*.62,o.z),this.wallMap.colorSpace=At,this.wallMap.anisotropy=8;let l=an.find(u=>u.id==="room"),c=St(l,l.w/2-.04,3.3);this.plane(this.rooms.get("room").g,this.wallMap,zu.w,zu.h,c.x,1.95,c.z,c.x>l.s?-Math.PI/2:Math.PI/2,l.s,!0);let h=St(l,-l.w/2+.05,3.3);this.licences.colorSpace=At,this.licences.anisotropy=8,this.plane(this.rooms.get("room").g,this.licences,Bu.w,Bu.h,h.x,1.98,h.z,Math.PI/2,l.s,!0),this.holo.rotation.z=a.a,this.rooms.get("workshop").g.add(this.holo),this.stars()}plane(e,t,n,r,s,o,a,l,c,h=!1){let u=new Ze(new sn(n,r),new rn({map:t,transparent:h})),d=c===null?cn(s,0,1):cn(c,s-c,0);u.position.set(d.x-Math.sin(d.a)*o,d.y+Math.cos(d.a)*o,a),u.quaternion.setFromAxisAngle(Pn.set(0,0,1),d.a).multiply(new Dt().setFromAxisAngle(Pn.set(0,1,0),l)),e.add(u)}street(){let e=Math.round(Et/Kf),t=Et/e,n=Yu(),r=Et/40,s=[{side:"near",g:{x0:-Me.door/2,x1:Me.door/2,y0:0,y1:Me.doorHigh},colour:13148224,light:16771272,id:"bay",name:"Bay"},...an.map(o=>({side:o.side,g:{x0:o.s-Me.door/2,x1:o.s+Me.door/2,y0:0,y1:Me.doorHigh},colour:o.colour,light:o.light,id:o.id,name:o.name}))];for(let o=0;o<e;o++){let a=In((o+.5)*t),l=a-t/2,c=a+t/2,h=new mt,u=new fs(null,.72),d=yi(700+o),f=g=>Math.abs(In(g-a))<t/2,m=g=>a+In(g-a);for(let g=0;g<40;g++){let x=m((g+.5)*r);Math.abs(x-a)<t/2+9&&u.lamp(x,Me.high-.3,yt,16770237,6.4)}for(let g of s){let x=m((g.g.x0+g.g.x1)/2);Math.abs(x-a)<t/2+7&&u.lamp(x,1.9,g.side==="near"?zt-.6:Bt+.6,g.light,4)}for(let g of n)Math.abs(m(g.s)-a)<t/2+6&&u.lamp(m(g.s),2,g.side==="near"?zt-.3:Bt+.3,9422079,.9);for(let g of rs)g.kind==="stall"&&Math.abs(m(g.u)-a)<t/2+6&&u.lamp(m(g.u),2.3,wo(g.side,0,1.4).z,ps,2.4);u.box(t,.2,Me.wide,a,-.1,yt,Wf),u.box(t,.2,Me.wide,a,Me.high+.1,yt,Xf,{cell:1.2}),u.box(t,.012,3.6,a,.004,yt,7633799);for(let g=Math.ceil(l/3)*3;g<c;g+=3)u.box(.05,.016,Me.wide,g,.006,yt,5660008);for(let g of[-1,1])u.box(t,.02,.07,a,.008,yt+g*1.85,Mi,{cell:2}),u.box(t,.22,.5,a,Me.high-.11,yt+g*(Me.wide/2-.25),7042176,{cell:2}),u.box(t,.05,.06,a,Me.high-.26,yt+g*(Me.wide/2-.52),16770751,{kind:"glow",cell:2});for(let g of["near","far"]){let x=g==="near"?zt-Me.wall/4:Bt+Me.wall/4,p=-hs(g),y=g==="near"?zt:Bt,v=[...s.filter(w=>w.side===g).map(w=>({...w.g,x0:m((w.g.x0+w.g.x1)/2)-Me.door/2,x1:m((w.g.x0+w.g.x1)/2)+Me.door/2})),...n.filter(w=>w.side===g).map(w=>({x0:m(w.s)-ds.w/2,x1:m(w.s)+ds.w/2,y0:ds.y0,y1:ds.y1}))];qu(u,l,c,Me.high,x,Me.wall/2,v,Hl,Zf);let b=v.filter(w=>w.y0===0).sort((w,C)=>w.x0-C.x0),A=l;for(let w of[...b,{x0:c,x1:c}]){let C=Math.min(c,w.x0-(w.x0===c?0:.18));C-A>.02&&(u.box(C-A,.06,.05,(A+C)/2,1.05,y+p*.02,Mi,{cell:2}),u.box(C-A,.16,.05,(A+C)/2,.08,y+p*.02,ft,{cell:2})),A=Math.max(A,w.x1+.18)}for(let w=Math.ceil(l/6)*6;w<c;w+=6)!v.some(C=>w>C.x0-.25&&w<C.x1+.25)&&!Hi.some(C=>C.side===g&&Math.abs(In(w-C.s))<2)&&u.box(.26,Me.high,.12,w,Me.high/2,y+p*.05,7042176);for(let w of n)w.side===g&&f(w.s)&&this.windowFrame(u,m(w.s),y,p)}for(let g=0;g<40;g++){let x=m((g+.5)*r);f(x)&&(u.box(.34,.07,3,x,Me.high-.06,yt,16773592,{kind:"glow"}),u.box(.5,.05,3.2,x,Me.high-.03,yt,ft),u.box(.22,.24,Me.wide,x+r/2,Me.high-.12,yt,7042176))}for(let g of s)f((g.g.x0+g.g.x1)/2)&&this.doorway(u,h,m((g.g.x0+g.g.x1)/2),g.side,g.colour,g.name);for(let g of rs)if(f(g.u)){let x=wo(g.side,m(g.u),g.v),p=-hs(g.side);Yf(u,g,x,p,d),g.kind==="stall"&&this.plane(h,Vl(g.goods==="fruit"?"Fruit":"Noodles",g.c??Mi),1.5,.33,x.x,.5,x.z+p*.745,p>0?0:Math.PI,null)}for(let g of Hi)if(f(g.s)){let x=m(g.s),p=-hs(g.side),y=(g.side==="near"?zt:Bt)+p*.05;u.box(3.4,2.2,.08,x,1.7,y,ft),this.plane(h,Pb(g.s),3.2,2,x,1.7,y+p*.05,g.side==="near"?0:Math.PI,null)}for(let g of yu)if(f(g)){let x=m(g);u.box(.1,.72,2.6,x,3.12,yt,ft);for(let p of[-1,1])u.box(.04,.6,.04,x,3.7,yt+p*1.1,Jn);for(let p of[1,-1])this.plane(h,kb(g,p),2.5,.65,x-p*.06,3.12,yt,-p*Math.PI/2,null)}u.build(this.mats,h),this.root.add(h),this.stretches.push({s:a,g:h})}}windowFrame(e,t,n,r){let{w:s,y0:o,y1:a}=ds,l=n-r*.1;for(let c of[o,a])e.box(s+.2,.1,.34,t,c,l,ft);for(let c of[-1,0,1])e.box(c?.1:.06,a-o,c?.34:.1,t+c*(s/2),(o+a)/2,l,ft);e.box(s,.03,.03,t,a-.07,n+r*.02,10474751,{kind:"glow"})}doorway(e,t,n,r,s,o){let a=-hs(r),l=r==="near"?zt:Bt,c=Me.door,h=Me.doorHigh,u=Me.wall+.24,d=l-a*(Me.wall/2);for(let m of[-1,1])e.box(.2,h+.1,u,n+m*(c/2+.08),(h+.1)/2,d,s);e.box(c+.36,.2,u,n,h+.1,d,s),e.box(c,.02,u,n,.012,d,ft);for(let m of[-1,1])e.box(.04,h-.1,.04,n+m*(c/2-.03),h/2,l+a*.1,16770751,{kind:"glow"});e.box(c+1,.07,.9,n,3.62,l+a*.48,s),e.box(c+.6,.03,.06,n,3.57,l+a*.8,16773592,{kind:"glow"}),this.plane(t,Vl(o,s),2.3,.5,n,3.3,l+a*.09,a>0?0:Math.PI,null);let f=n+c/2+.5;e.box(.07,.46,1.5,f,2.95,l+a*.85,ft);for(let m of[1,-1])this.plane(t,Vl(o,s),1.44,.4,f-m*.045,2.95,l+a*.85,-m*Math.PI/2,null)}room(e){let t=new mt,n=new fs(e.s,.66),r=hs(e.side),s=yi(e.s+900),o=(g,x)=>St(e,g,x),a=o(0,e.d/2),l=new Re(e.colour).lerp(new Re(10133933),.45).getHex(),c=Math.max(1,Math.round(e.w/4.6)),h=Math.max(1,Math.round(e.d/3.6)),u=e.w/c;for(let g=0;g<c;g++)for(let x=0;x<h;x++){let p=o(-e.w/2+(g+.5)*u,(x+.5)*e.d/h);n.lamp(p.x,e.h-.35,p.z,e.light,5.2),n.box(u*.5,.06,.26,p.x,e.h-.04,p.z,e.light,{kind:"glow"}),n.box(u*.5+.12,.05,.38,p.x,e.h-.02,p.z,ft)}for(let g of e.things)g.kind==="lamp"&&n.lamp(o(g.u,0).x,1.6,o(0,g.v).z,ps,1.6);let d=e.id==="bar"||e.id==="room"||e.id==="library"||e.id==="theatre"||!!e.homes;n.box(e.w,.2,e.d+.02,a.x,-.1,a.z,d?8018498:e.id==="clinic"?11845062:Wf);for(let g=-e.w/2+(d?.5:2);g<e.w/2;g+=d?.5:2)n.box(.025,.008,e.d,a.x+g,.003,a.z,d?5914672:5988974,{cell:2});n.box(e.w,.2,e.d,a.x,e.h+.1,a.z,Xf,{cell:1.2}),qu(n,e.s-e.w/2,e.s+e.w/2,e.h,o(0,-Me.wall/4).z,Me.wall/2,[{x0:e.s-Me.door/2,x1:e.s+Me.door/2,y0:0,y1:Me.doorHigh}],Hl,l);for(let g of[-1,1])for(let[x,p,y]of[[0,1.05,l],[1.05,e.h,Hl]])n.box(.2,p-x,e.d,a.x+g*(e.w/2+.1),(x+p)/2,a.z,y);let f=o(0,e.d+.1).z,m=e.window?[{x0:e.s+e.window[0],x1:e.s+e.window[1],y0:1.05,y1:e.h-.6}]:[];qu(n,e.s-e.w/2,e.s+e.w/2,e.h,f,.2,m,Hl,l),n.box(e.w,.06,.05,a.x,1.05,o(0,e.d-.02).z,e.colour);for(let g of[-1,1])n.box(.05,.06,e.d,a.x+g*(e.w/2-.02),1.05,a.z,e.colour);if(e.window){let[g,x]=e.window,p=x-g,y=Math.round(p/2.4);for(let v=0;v<=y;v++)n.box(.12,e.h-1.65,.3,a.x+g+v*p/y,(e.h+.45)/2,f,ft);for(let v of[1.05,e.h-.6])n.box(p+.1,.1,.34,a.x+(g+x)/2,v,f,ft)}for(let g of e.things)Yf(n,g,o(g.u,g.v),r,s);this.extras(n,e,t),n.build(this.mats,t),this.root.add(t),this.rooms.set(e.id,{s:e.s,w:e.w,g:t})}extras(e,t,n){let r=(o,a)=>St(t,o,a),s=t.side==="near"?0:Math.PI;if(t.homes)for(let o of zi.filter(a=>a.hall===t.id)){let{q:a,v:l}=ns(o),c=r(a*Vt.half,l),h=new mt,u=new fs(t.s,.66);u.lamps.push(...e.lamps),u.box(.1,2.3,Vt.door,c.x,1.15,c.z,o.door),u.box(.13,.7,Vt.door-.4,c.x,1.6,c.z,new Re(o.door).multiplyScalar(.8).getHex()),u.box(.16,.05,.16,c.x,1.05,c.z+.45,Mi,{kind:"metal"}),u.build(this.mats,h),n.add(h),this.leaves.push({who:o.who,leaf:h}),o.who&&e.lamp(r(a*(Vt.half+2.6),l).x,2.6,c.z,ps,2.2)}for(let o of t.things)if(o.kind==="tree"){let a=new mt,l=new fs(t.s,.66),c=r(o.u,o.v);l.lamps.push(...e.lamps),Cb(l,c.x,c.z),l.build(this.mats,a),n.add(a),this.trees[o.at]=a}if(t.id==="library"){let o=cn(t.s,0,0);this.stones.position.set(o.x,o.y,0),this.stones.rotation.z=o.a,n.add(this.stones)}if(t.id==="workshop"){let o=r(Cn.u,Cn.v);e.cyl(Cn.r-.05,Cn.r+.05,.5,o.x,.25,o.z,ft),e.cyl(Cn.r-.15,Cn.r-.15,.04,o.x,.52,o.z,qf,{kind:"glow"}),e.shade(3.2,3.2,o.x,o.z);for(let l of Gu){let c=r(l.u,l.v);e.shade(2.2,2.2,c.x,c.z),e.box(1.5,.1,1.45,c.x,.76,c.z,Mi),e.box(1.35,.7,1.3,c.x,.36,c.z,4673114),e.box(.03,.06,1.2,c.x+.7,.6,c.z,qf,{kind:"glow"})}for(let l of Vu){let c=r(l.u,l.v);e.shade(2.6,2.6,c.x,c.z),e.box(1.8,.45,1.8,c.x,.22,c.z,4673114),e.box(.03,.06,1.6,c.x-.92,.3,c.z,16756832,{kind:"glow"})}let a=r(0,t.d/2);e.box(t.w,.22,.16,a.x,t.h-.5,r(0,7).z,Mi),e.box(.5,.3,.4,a.x+2.6,t.h-.72,r(0,7).z,ft),e.box(.03,1.1,.03,a.x+2.6,t.h-1.4,r(0,7).z,Jn);for(let l of[-1,1])e.box(.1,.012,9.5,a.x+l*5.4,.006,r(0,5.6).z,Mi)}if(t.id==="clinic"){let o=r(0,t.d-.02).z,a=r(-2.6,0).x;e.box(.9,.26,.05,a,2.85,o,16738906,{kind:"glow"}),e.box(.26,.9,.05,a,2.85,o,16738906,{kind:"glow"});for(let l of[2.1,6.3])e.box(.03,2.2,2.6,r(l,0).x,1.1,r(0,5.9).z,11132118);e.box(.03,.03,.03,a,.1,r(0,1).z,ft)}if(t.id==="room"&&e.box(.5,.34,.05,r(1.9,0).x,.98,r(0,6.15).z,2060166,{kind:"glow"}),t.id==="bar"){let o=r(-3.4,0).x;for(let a=0;a<4;a++){let l=o-3+a*2,c=r(0,7.9).z;e.box(.02,.9,.02,l,t.h-.45,c,ft),e.cyl(.07,.2,.2,l,t.h-.95,c,16760944,{kind:"glow"}),e.lamp(l,t.h-1.2,c,16756832,1.5)}e.box(7.4,.05,.05,r(-3.8,0).x,2.32,r(0,11.3).z,16751194,{kind:"glow"}),this.plane(n,Vl("The Low Orbit",16751194),2.6,.57,r(-t.w/2+.02,0).x,2.6,r(0,5).z,Math.PI/2,t.s)}}stars(){let e=yi(5),t=2600,n=new Float32Array(t*3),r=new Float32Array(t*3);for(let o=0;o<t;o++){let a=e()*2-1,l=e()*Math.PI*2,c=Math.sqrt(1-a*a),h=.45+e()*.75,u=e();n.set([c*Math.cos(l)*700,c*Math.sin(l)*700,a*700],o*3),r.set([h,h*(.9+u*.08),h*(1.12-u*.3)],o*3)}let s=new Rt().setAttribute("position",new pt(n,3)).setAttribute("color",new pt(r,3));this.sky.add(new Fs(s,new Vr({size:1.9,sizeAttenuation:!1,vertexColors:!0}))),this.sky.position.set(0,Me.r,0),this.root.add(this.sky)}license(e,t,n){let r=`${e} ${t}`;if(r===this.hung)return;this.hung=r;let s=()=>{Nf(this.licences.image,e,t,this.ships),this.licences.needsUpdate=!0};for(let o of e){let a=this.ships.has(o)?"":n(o);if(!a)continue;let l=new Image;l.onload=()=>{this.ships.set(o,l),this.hung===r&&s()},l.src=a}s()}dress(e,t,n){for(let s of this.leaves)s.leaf.visible=!(s.who&&e.has(s.who));for(let s of["gardens","school"])this.trees[s].visible=t===s;if(this.stones.children.length===Math.min(n.length,vr.length*6))return;for(let s of this.stones.children)s.geometry.dispose(),s.material.dispose();this.stones.clear();let r=an.find(s=>s.id==="library");n.slice(0,vr.length*6).forEach((s,o)=>{let a=new Ze(new Xt(.13,0),new Yr({color:s,flatShading:!0})),l=St(r,6.12+o%2*.36,vr[Math.floor(o/6)]-.36+Math.floor(o/2)%3*.36);a.position.set(l.x-r.s,1.1,l.z),a.rotation.set(o,o*2.1,0),this.stones.add(a)})}sight(e,t){let n=s=>Math.abs(In(s-t)),r=e==="street";for(let s of this.stretches)s.g.visible=n(s.s)<Kf/2+(r?36:26);for(let[s,o]of this.rooms)o.g.visible=s===e||(r?n(o.s)<36:n(o.s)<24)}};var Jf=`attribute vec4 aAt; varying vec2 vP; varying vec3 vV;
void main(){ vec3 T=vec3(cos(aAt.x),sin(aAt.x),0.),U=vec3(-sin(aAt.x),cos(aAt.x),0.),N=vec3(0.,0.,aAt.y);
 if(abs(aAt.y)>1.5){ N=-T*sign(aAt.y); T=vec3(0.,0.,1.); }
 vec3 w=position-cameraPosition; vP=aAt.zw; vV=vec3(dot(w,T),dot(w,U),-dot(w,N)); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,Zu=`attribute vec4 aAt; varying vec2 vP; varying vec3 vV;
void main(){ vec3 T=vec3(cos(aAt.x),sin(aAt.x),0.),U=vec3(-sin(aAt.x),cos(aAt.x),0.);
 vec3 w=position-cameraPosition; vP=vec2(aAt.z,position.z); vV=vec3(dot(w,T),w.z,dot(w,U)); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,Sr=`uniform sampler2D uT; uniform float t,night,dusk; varying vec2 vP; varying vec3 vV;
vec4 rnd(vec2 i){ return texture2D(uT,(i+.5)/256.); }
float n(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture2D(uT,(i+f+.5)/256.).r; }
float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+19.)*.15; }
float net(vec2 p){ float a=1.-abs(2.*n(p+vec2(t*.22,t*.13))-1.), b=1.-abs(2.*n(p*1.3-vec2(t*.17,t*.2)+40.)-1.); return pow(a*b,4.); }
vec3 warm(vec3 c){ return mix(c,c*vec3(1.35,.82,.62)+vec3(.07,.02,.02),dusk*.75); }
`,$u="vec2 sl=vV.xy/max(vV.z,.04); float sn=length(sl); sl*=min(1.,3.2/max(sn,.001));",Lb=Sr+`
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
void main(){ ${$u}
  vec2 f=vP+sl*7.; float up=clamp(f.y*.13+.35,0.,1.); vec3 w=mix(mix(vec3(.01,.27,.42),vec3(.32,.88,.9),up),mix(vec3(.004,.02,.07),vec3(.02,.13,.3),up),night), c=w;
  float ry=pow(n(vec2(f.x*.42+f.y*.16,t*.12)),3.)*1.5+pow(n(vec2(f.x*1.1+f.y*.3,t*.2+9.)),4.); c+=ry*up*mix(vec3(.5,.62,.5),vec3(.05,.12,.25),night);
  if(sl.y<-.01){ float d=(vP.y-.4)/-sl.y; if(d<16.){ vec2 g=vec2(vP.x+sl.x*d,d); vec3 sd=mix(vec3(.93,.85,.62)*(.6+.9*net(g*1.1)),vec3(.03,.07,.15)+vec3(0.,.35,.4)*pow(n(g*7.),9.)*3.,night); c=mix(c,mix(sd,w,1.-exp(-d*.2)),smoothstep(16.,9.,d)); } }
  coral(c,vP+sl*6.,6.,4.,w); shoal(c,vP+sl*4.6,4.6,1.,w); coral(c,vP+sl*3.4,3.4,3.,w); coral(c,vP+sl*1.9,1.9,2.,w); shoal(c,vP+sl*1.1,1.1,0.,w); coral(c,vP+sl*.55,.55,1.,w);
  vec2 b=vP+sl*.8; b.y-=t*.3; vec2 bi=floor(b*2.); vec4 h=rnd(bi+90.); float br=length(fract(b*2.)-.3-h.xy*.4); c+=step(.86,h.z)*smoothstep(.07,.05,br)*smoothstep(.02,.06,br)*mix(vec3(.6),vec3(.1,.9,1.),night);
  vec2 p=vP+sl*2.4+vec2(sin(t*.1),t*.05); vec4 z=rnd(floor(p*4.)+17.); c+=night*step(.72,z.x)*smoothstep(.09,0.,length(fract(p*4.)-.5+(z.yz-.5)*.6))*(.5+.5*sin(t*1.5+z.w*20.))*vec3(.2,1.,.9);
  gl_FragColor=vec4(warm(c),1.); }`,Db=Sr+`
void trees(inout vec3 c,vec2 q,float d,float k,vec3 w){
  float W=1.1+k*.42,id=floor(q.x/W); vec4 h=rnd(vec2(id+k*37.,k*5.+2.)); float fog=1.-exp(-d*.16),aa=.012+.004*d;
  float r=(.1+.2*h.y)*(1.+.9*exp(-max(q.y-.3,0.)*2.4))+.03*n(vec2(q.y*2.,id)),x=(fract(q.x/W)-.5)*W-(h.x-.5)*.4+.1*sin(q.y*.8+h.w*6.);
  if(h.z<.86){ float m=smoothstep(r,r-aa,abs(x)),b=n(vec2(x*22.+id,q.y*2.4)),mo=smoothstep(.45,.75,n(q*3.+k)+.35-q.y*.13); vec3 col=mix(mix(vec3(.3,.19,.11),vec3(.56,.4,.25),b),vec3(.3,.5,.12),mo)*(.62-.7*x/r*.6);
    vec3 nt=col*vec3(.08,.13,.22)+vec3(.05,.45,.5)*mo*b*.5; c=mix(c,mix(mix(col,nt,night),w,fog),m); }
  float lf=fb(q*vec2(1.3,1.7)+k*13.)+.12*n(q*9.+t*.25)+(q.y-3.15-.25*k)*.34; float m=smoothstep(.56,.56+aa*2.,lf); vec3 g=mix(vec3(.13,.36,.08),vec3(.62,.8,.2),n(q*6.+k*3.)*.8+.2*sin(t*.4+q.x)); c=mix(c,mix(mix(g,g*vec3(.03,.1,.18),night),w,fog),m);
  float fx=q.x*3.2+k*9.,fi=floor(fx); float fh=.62+.5*n(vec2(q.x*1.3+k*9.,3.)),fr=abs(fract(fx+.18*sin(t*.7+fi))-.5); float fm=smoothstep(aa*2.,0.,q.y-fh+fr*.75-.16*abs(sin(q.y*26.+fi))); vec3 fc=mix(vec3(.1,.32,.09),vec3(.42,.68,.18),clamp(q.y-.2+.3*n(vec2(fi,k)),0.,1.)); c=mix(c,mix(mix(fc,fc*vec3(.03,.12,.17),night),w,fog),fm);
  float mx=q.x/.8,mi=floor(mx); vec4 z=rnd(vec2(mi+k*23.,k+71.)); if(z.x>.5){ vec2 l=vec2((fract(mx)-.5)*.8,q.y-(.62+.42*z.y)); float R=.1+.13*z.z; vec2 e=l/vec2(R,R*.62); float cap=smoothstep(1.,.9,length(e))*step(-.02,l.y),st=smoothstep(R*.2,R*.2-aa,abs(l.x))*step(l.y,0.); vec3 mc=z.w<.5?vec3(.95,.3,.2):vec3(.98,.75,.35),gc=z.w<.5?vec3(.1,.95,1.):vec3(1.,.45,.9);
    vec3 cc=mix(mc*(.6+.5*e.y)+.5*step(.78,n(l*22.+mi)),gc*(.55+.7*e.y),night); c=mix(c,mix(cc,w,fog*(1.-.5*night)),cap); c=mix(c,mix(mix(vec3(.9,.85,.7),gc*.5,night),w,fog),st); c+=night*gc*.22*exp(-dot(l,l)*14.)*(1.-fog); }
}
void fly(inout vec3 c,vec2 q,float k){ q+=vec2(sin(t*.23+k),cos(t*.31+k*2.))*.4; vec2 i=floor(q*1.3); vec4 z=rnd(i+k*61.); vec2 l=fract(q*1.3)-.5+(z.xy-.5)*.6+.12*vec2(sin(t+z.z*9.),cos(t*1.3+z.w*9.)); float p=max(0.,sin(t*1.4+z.w*30.)); c+=step(.4,z.z)*night*p*(exp(-dot(l,l)*900.)*1.6+exp(-dot(l,l)*70.)*.3)*vec3(1.,.92,.35); }
void main(){ ${$u}
  vec2 f=vP+sl*11.; float up=clamp(f.y*.09+.3,0.,1.); vec3 w=mix(mix(vec3(.5,.66,.28),vec3(.98,.95,.62),up),mix(vec3(.012,.05,.09),vec3(.05,.17,.27),up),night), c=w;
  vec2 mo=f*.12-vec2(floor(f.x*.12/3.)*3.+1.5,.62); c+=night*(smoothstep(.2,.185,length(mo))*vec3(.75,.85,.9)+exp(-dot(mo,mo)*7.)*vec3(.12,.25,.32));
  if(sl.y<-.01){ float d=(vP.y-.35)/-sl.y; if(d<22.){ vec2 g=vec2(vP.x+sl.x*d,d); vec3 gd=mix(vec3(.24,.42,.1),vec3(.75,.8,.25),smoothstep(.45,.75,fb(g*.9))); c=mix(c,mix(mix(gd,gd*vec3(.04,.12,.18),night),w,1.-exp(-d*.16)),smoothstep(22.,12.,d)); } }
  trees(c,vP+sl*9.,9.,4.,w); trees(c,vP+sl*5.6,5.6,3.,w); fly(c,vP+sl*4.4,3.);
  float sh=pow(n(vec2((f.x*.8+f.y*1.1)*.55,t*.06)),3.); c+=sh*mix(vec3(.62,.55,.22),vec3(.03,.1,.14),night);
  trees(c,vP+sl*3.,3.,2.,w); fly(c,vP+sl*2.,2.); trees(c,vP+sl*1.1,1.1,1.,w); fly(c,vP+sl*.4,1.);
  gl_FragColor=vec4(warm(c),1.); }`,Nb=Sr+`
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
void main(){ ${$u}
  vec2 f=vP+sl*30.; vec3 c=sky(f); vec2 su=f*.05-vec2(floor(f.x*.05/4.)*4.+2.,.55); c+=(1.-night)*(smoothstep(.17,.155,length(su))*vec3(.5,.4,.2)+exp(-dot(su,su)*3.5)*vec3(.4,.26,.1)); 
  vec2 sp=f*.55; vec4 z=rnd(floor(sp)); c+=night*step(.55,z.x)*smoothstep(.13*z.y+.03,0.,length(fract(sp)-.5+(z.zw-.5)*.7))*(.6+.4*sin(t*2.+z.y*40.));
  if(night>.01){ for(int i=0;i<3;i++){ float k=float(i),ax=f.x*.07+k*3.1+.9*n(vec2(f.x*.06+t*.05,k*9.+t*.04)),ln=pow(1.-abs(2.*n(vec2(ax*1.6+f.y*.012,k+t*.05))-1.),5.),y=f.y*.05-.1-.2*k; float a=ln*smoothstep(-.1,.25,y)*exp(-max(y,0.)*1.7)*(.6+.5*n(vec2(f.x*1.7,t*.6+k))); c+=night*a*mix(vec3(.1,1.,.55),vec3(.8,.2,1.),clamp(y*.9+.15*k,0.,1.))*1.15; } }
  cloud(c,vP+sl*26.,26.,4.); isle(c,vP+sl*15.,15.,2.); cloud(c,vP+sl*11.,11.,3.); isle(c,vP+sl*6.,6.,.8); cloud(c,vP+sl*4.,4.,2.); cloud(c,vP+sl*1.2,1.2,1.);
  gl_FragColor=vec4(warm(c),1.); }`,Ub=Sr+"void main(){ vec2 s=vV.xy/max(vV.z,.04); s*=min(1.,3./max(length(s),.001)); vec2 p=vP+s*1.2; float a=net(p*.8)+.6*net(p*1.7+5.),b=n(p*.5+t*.1); vec3 d=mix(vec3(.1,.58,.72),vec3(.55,.95,.95),b)+a*1.3,g=mix(vec3(.01,.05,.16),vec3(.03,.18,.36),b)+a*vec3(.15,.5,.7); gl_FragColor=vec4(warm(mix(d,g,night)),1.); }",Ob=Sr+`void main(){ vec2 s=vV.xy/max(vV.z,.04); s*=min(1.,3./max(length(s),.001)); vec3 c=mix(vec3(.93,.97,.72),vec3(.03,.1,.2),night); vec2 z=vP+s*6.; vec4 h=rnd(floor(z*1.5)+3.); c+=night*step(.6,h.x)*smoothstep(.09,0.,length(fract(z*1.5)-.5+(h.yz-.5)*.6));
 for(int i=0;i<3;i++){ float k=float(i); vec2 p=vP+s*(3.-k*1.2)+.05*sin(t*.5+k+vP.yx*2.); float l=fb(p*(1.1+k*.25)+k*21.)+.16*n(p*8.); vec3 g=mix(vec3(.16,.4,.08),vec3(.66,.86,.24),n(p*5.+k)*(1.-.2*k)); c=mix(c,mix(g,g*vec3(.04,.12,.2),night),smoothstep(.57,.61,l)); } gl_FragColor=vec4(warm(c),1.); }`,Fb=Sr+"void main(){ vec2 s=vV.xy/max(vV.z,.04); s*=min(1.,3./max(length(s),.001)); vec2 p=vP+s*9.; vec3 c=mix(vec3(.2,.5,.9),vec3(.012,.018,.07),night); vec4 z=rnd(floor(p*1.1)); c+=night*step(.5,z.x)*smoothstep(.1*z.y+.03,0.,length(fract(p*1.1)-.5+(z.zw-.5)*.7)); float l=pow(1.-abs(2.*n(vec2(p.x*.09+n(p*.2)*.5,p.y*.25+t*.05))-1.),5.); c+=night*l*vec3(.1,.8,.6); vec2 q=vP*.35+s*1.4+t*.03; float m=smoothstep(.5,.72,fb(q)); c=mix(c,mix(mix(vec3(.8,.78,.92),vec3(1.),fb(q*2.+3.)),vec3(.07,.09,.2),night),m); gl_FragColor=vec4(warm(c),1.); }",Ju={reef:[Lb,Ub],forest:[Db,Ob],sky:[Nb,Fb]},Ku=Sr+"void main(){ vec2 p=vP; float e=1.-smoothstep(2.6,4.,abs(p.y-MIDZ)); vec3 c=vec3(0.); #X gl_FragColor=vec4(warm(max(c,0.)),1.); }",jf={reef:Ku.replace("#X","c=net(p*.9)*mix(vec3(.3,.42,.4),vec3(.03,.2,.32),night)*1.2+mix(vec3(-.0,.05,.06),vec3(0.,.02,.05),night);"),forest:Ku.replace("#X","float l=smoothstep(.5,.66,fb(p*.8+.12*sin(t*.3+p.yx)))*(.6+.4*n(p*3.)); c=l*mix(vec3(.4,.36,.14),vec3(.02,.09,.12),night)+night*vec3(0.,.02,.02);"),sky:Ku.replace("#X","float l=smoothstep(.35,.7,fb(p*.3+t*.02)),a=pow(1.-abs(2.*n(vec2(p.x*.16+n(p*.3)*.6,p.y*.2+t*.05))-1.),3.); c=mix(l*vec3(.2,.17,.12),a*vec3(.03,.24,.2)+(1.-a)*vec3(.05,.02,.1),night);")};var Ki=i=>()=>{i=i+1831565813|0;let e=Math.imul(i^i>>>15,1|i);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296},Yi={uT:{value:null},t:{value:0},night:{value:0},dusk:{value:0}};{let i=Ki(4),e=new Uint8Array(256*256*4).map(()=>Math.floor(i()*256)),t=new Li(e,256,256);t.wrapS=t.wrapT=ki,t.magFilter=t.minFilter=tn,t.needsUpdate=!0,Yi.uT.value=t}function zb(){let i=[];for(let e of[!0,!1]){let t=[],n=e?"near":"far",r=(o,a)=>{for(let l of[-Et,0,Et])t.push([o+l-a,o+l+a])};e&&r(0,1.95);for(let o of an)o.side===n&&r(o.s,1.95);for(let o of Yu())o.side===n&&r(o.s,1.95);for(let o of Hi)o.side===n&&r(o.s,1.95);for(let o=-144;o<=144;o+=6)r(o,.24);let s=-Et/2;for(let[o,a]of t.sort((l,c)=>l[0]-c[0])){if(o>Et/2)break;o-s>.7&&i.push({near:e,x0:s,x1:o}),s=Math.max(s,a)}Et/2-s>.7&&i.push({near:e,x0:s,x1:Et/2})}return i}var th=zb(),To=1.16,Ao=3.66;function ju(i,e,t,n,r,s,o=null){let a=new sn(1,1,o===null?Math.max(1,Math.ceil((e-i)/.8)):1,1),l=a.attributes.position,c=new Float32Array(l.count*4);for(let h=0;h<l.count;h++){let u=i+(l.getX(h)+.5)*(e-i),d=t+(l.getY(h)+.5)*(n-t),f=o===null?cn(u,0,1):cn(o,u-o,0);l.setXYZ(h,f.x-Math.sin(f.a)*d,f.y+Math.cos(f.a)*d,r),c.set([f.a,s,u,d],h*4)}return a.setAttribute("aAt",new pt(c,4)),a}function Qf(i,e,t,n,r){let s=new sn(1,1,Math.max(1,Math.ceil((e-i)/.8)),1),o=s.attributes.position,a=new Float32Array(o.count*4);for(let l=0;l<o.count;l++){let c=i+(o.getX(l)+.5)*(e-i),h=t+(o.getY(l)+.5)*(n-t),u=cn(c,0,1);o.setXYZ(l,u.x-Math.sin(u.a)*r,u.y+Math.cos(u.a)*r,h),a.set([u.a,1,c,r],l*4)}return s.setAttribute("aAt",new pt(a,4)),s}var it=i=>new Re().setHex(i,ai);function rt(i,e){let t=i.index?i.toNonIndexed():i,n=t.attributes.position,r=new Float32Array(n.count*4),s=new P;for(let o=0;o<n.count;o++){let[a,l]=e(s.fromBufferAttribute(n,o));r.set([a.r,a.g,a.b,l],o*4)}for(let o of Object.keys(t.attributes))o!=="position"&&o!=="normal"&&t.deleteAttribute(o);return t.setAttribute("aC",new pt(r,4)),t}var un=(i,e=0)=>{let t=it(i);return()=>[t,e]},hp=(i,e,t,n,r=0,s=0,o=0)=>i.applyMatrix4(new Ae().makeRotationFromEuler(new Gt(r,s,o)).setPosition(e,t,n));function ep(i,e,t,n,r,s,o){let a=Ki(i),l=[],c=new P(0,1,0),h=it(s),u=it(o),d=(f,m,g,x,p)=>{let y=f.clone().addScaledVector(m,g),v=new kt(x*.72,x,g,6,1).translate(0,g/2,0).applyQuaternion(new Dt().setFromUnitVectors(c,m)).translate(f.x,f.y,f.z),b=1-p/e,A=h.clone().lerp(u,b);if(l.push(rt(v,()=>[A,b*b])),p===0){l.push(rt(new Xt(x*1.05,1).translate(y.x,y.y,y.z),()=>[u,1]));return}let w=p===e?4:2+Math.floor(a()*1.6);for(let C=0;C<w;C++){let I=m.clone().add(new P(a()-.5,a()*.5,a()-.35).multiplyScalar(r)).normalize();d(y,I,g*(.72+a()*.2),x*.74,p-1)}};return d(new P,new P(0,.75,.65).normalize(),t,n,e),Lt(l)}function Bb(i,e,t){let n=Ki(i),r=[],s=it(e),o=it(t);for(let a=0;a<9;a++){let l=.2+n()*.5,c=.045+n()*.035,h=new Di([[c*.8,0],[c,l*.8],[c*1.25,l],[c*.9,l+.01],[c*.7,l*.6]].map(([u,d])=>new j(u,d)),9);r.push(rt(hp(h,(n()-.5)*.45,0,.05+n()*.18,.35+n()*.4,0,(n()-.5)*.7),u=>{let d=Math.min(1,Math.max(0,u.y/.6));return[s.clone().lerp(o,d),d*d*1.2]}))}return Lt(r)}function Qu(i,e,t,n,r,s){let o=Ki(i),a=[];for(let l=0;l<6;l++){let c=e*(.45+o()*.6),h=(o()-.5)*1.1,u=.06+o()*.3,d=Array.from({length:6},(f,m)=>new P(h+Math.sin(m*1.1+l)*.05,-(m*c)/5,u+Math.cos(m+l)*.03));a.push(rt(new js(new Xr(d),10,.008,4),un(t)));for(let f=.05;f<c;f+=.055){let m=r*(.7+o()*.6),g=new ui(m,5).scale(.55,1,1).translate(0,-m,0),x=it(t).lerp(it(n),o());a.push(rt(hp(g,h+Math.sin(f/c*5.5+l)*.05,-f,u,.4-o()*.8,o()*6,(o()-.5)*1.8),()=>[x,.05]))}if(s)for(let f=0;f<2;f++)a.push(rt(new Xt(.035+o()*.02,1).translate(h,-c*(.6+.4*f)-.02,u+.02),un(s,1.3)))}return Lt(a)}function tp(i,e,t){let n=Ki(i),r=[],s=it(e),o=it(t);for(let a=0;a<7;a++){let l=.09+n()*.15,c=(n()-.5)*.6,h=a*.13+n()*.05;r.push(rt(new wn(l,14,5,0,Math.PI*2,0,Math.PI/2).scale(1,.42,1).translate(c,h,.02),u=>{let d=Math.min(1,Math.hypot(u.x-c,u.z)/l);return[s.clone().lerp(o,d),.35+d]})),r.push(rt(new ui(l,14).rotateX(Math.PI/2).translate(c,h,.02),un(16771520,1.2)))}return Lt(r)}function np(i){let e=Ki(i),t=[];for(let n=0;n<13;n++){let r=.14+e()*.2;t.push(rt(new Xt(r,2).translate((e()-.5)*1.6,(e()-.5)*.24,.05+e()*.2),s=>{let o=Math.min(1,Math.max(0,s.y*1.6+.5));return[it(13220061).lerp(it(16777215),o),.1*(1-o)]}))}return Lt(t)}function Hb(i){let e=Ki(i),t=[];for(let n=0;n<4;n++){let r=(n-1.5)*.3,s=.3+e()*.75,o=.25+e()*.2,a=.07+e()*.035;t.push(rt(new kt(.004,.004,s,3).translate(r,-s/2,o),un(13148224))),t.push(rt(new wn(a,12,9).scale(1,1.25,1).translate(r,-s-a,o),l=>[it([16747082,16760928,15755898,9425151][n]),1.25])),t.push(rt(new kt(a*.5,a*.5,.02,8).translate(r,-s+.02,o),un(13148224)))}return Lt(t)}var ip=(i,e=0)=>{let t=new On(i.map(([n,r])=>new j(n,r)));return new ar(t,4).rotateX(Math.PI/2).translate(0,e,0)},Yl=i=>Lt([ip(i),ip(i.map(([e,t])=>[e,-t]).reverse())]),rp=(i,e)=>Lt([rt(new wn(.5,14,9).scale(1,.46,.2),t=>[Math.abs(t.x-.12)<.06?it(16777215):it(i).lerp(it(e),Math.max(0,.5-t.y*2)),.25]),rt(new ar(new On([[-.42,0],[-.82,.3],[-.72,0],[-.82,-.3]].map(([t,n])=>new j(t,n)))),un(e,.5)),rt(new ar(new On([[.2,.2],[-.2,.4],[-.3,.15]].map(([t,n])=>new j(t,n)))),un(e,.5))]),sp=()=>Lt([rt(Yl([[.5,0],[.28,.35],[-.05,1.05],[-.2,.5],[-.42,0]]),i=>[it(1788528).lerp(it(8378608),Math.min(1,Math.abs(i.z))),.3+Math.abs(i.z)]),rt(new wn(.5,14,8).scale(1,.2,.42),i=>[i.y<0?it(15136506):it(1788528),.25]),rt(new kt(.004,.03,.9,5).rotateZ(Math.PI/2).translate(-.85,0,0),un(1788528,.3))]),op=i=>{let e=[rt(new wn(.5,18,8,0,Math.PI*2,0,Math.PI/2).scale(1,.85,1),t=>[it(i),.5+.7*(1-t.y*2)])];for(let t=0;t<9;t++){let n=t*.7,r=.36;e.push(rt(new sn(.035,1.5+t%3*.3,1,9).translate(0,-.75,0).rotateY(n).translate(Math.cos(n)*r,0,Math.sin(n)*r),s=>[it(i),1+s.y*.4]))}return Lt(e)},eh=(i,e)=>Lt([rt(Yl([[.05,.02],[.45,.35],[.4,.8],[.05,.62],[-.3,.55],[-.35,.2]]),t=>[Math.abs(t.z)>.6?it(2102284):it(i).lerp(it(e),Math.abs(t.z)),.9]),rt(new Xs(.035,.42,3,6).rotateZ(Math.PI/2),un(2102284))]),ap=(i,e)=>Lt([rt(Yl([[.22,.02],[.18,.5],[-.18,1.05],[-.12,.45],[-.2,.02]]),t=>[it(i).lerp(it(e),Math.min(1,Math.abs(t.z))),.25]),rt(new wn(.5,10,7).scale(.85,.26,.24),t=>[t.x>.25?it(e):it(i),.2]),rt(Yl([[-.3,0],[-.8,.2],[-.66,0]]),un(e,.3)),rt(new hi(.05,.16,6).rotateZ(-Math.PI/2).translate(.48,0,0),un(15769648))]),Gb=()=>Lt([rt(new kt(.34,.24,.8,12,1,!0),i=>[it(16751178).lerp(it(16769696),.5-i.y),1.15]),rt(new ui(.34,12).rotateX(-Math.PI/2).translate(0,.4,0),un(14182960,.8))]),Vb=()=>{let i=[],e=[[1,0,0],[.75,.22,.1],[.75,.22,-.1],[.7,-.16,.12],[.7,-.16,-.12],[.2,.3,.2],[.2,.3,-.2],[.2,-.26,.2],[.2,-.26,-.2],[-.4,.16,0],[-.4,-.08,0],[-.85,.08,0],[-1.15,.16,.34],[-1.15,.16,-.34],[.1,-.3,.62],[.1,-.3,-.62]];for(let t of e)i.push(rt(new Js(.035,0).translate(...t),un(16777215,1.6)));for(let[t,n]of[[0,1],[0,2],[0,3],[0,4],[1,5],[2,6],[3,7],[4,8],[1,3],[2,4],[5,7],[6,8],[5,6],[7,8],[5,9],[6,9],[7,10],[8,10],[9,11],[10,11],[9,10],[11,12],[11,13],[7,14],[8,15],[3,14],[4,15]]){let r=new P(...e[t]),s=new P(...e[n]),o=s.clone().sub(r),a=o.length();i.push(rt(new kt(.006,.006,a,4,4).applyQuaternion(new Dt().setFromUnitVectors(new P(0,1,0),o.normalize())).translate((r.x+s.x)/2,(r.y+s.y)/2,(r.z+s.z)/2),un(7325951,1)))}return Lt(i)},Wb={reef:()=>({grow:[{geo:ep(3,4,.17,.034,1.5,12728906,16751226),at:"foot",every:1,size:[.75,1.25],sway:.01},{geo:Bb(8,6961856,14721279),at:"foot",every:1.3,size:[.8,1.3],sway:.01},{geo:ep(9,3,.2,.03,1.9,12614168,16769136),at:"foot",every:1.7,size:[.7,1.1],sway:.02},{geo:Qu(5,.85,3111482,10141760,.05,0),at:"top",every:1.5,size:[.9,1.2],sway:.1}],life:[{geo:rp(16751130,16767072),n:380,size:[.16,.26],y:[1.9,3.3],lane:2.7,speed:.75,when:"day",move:"fish",beat:9,flock:10},{geo:rp(2783984,10152191),n:340,size:[.14,.22],y:[2,3.4],lane:2.8,speed:.95,when:"day",move:"fish",beat:11,flock:12},{geo:sp(),n:9,size:[.8,1.1],y:[2.85,3.3],lane:1.4,speed:.8,when:"day",move:"wings",beat:1.6},{geo:op(4253951),n:110,size:[.26,.5],y:[2.5,3.5],lane:2.9,speed:.07,when:"night",move:"jelly",beat:1.7},{geo:op(16734944),n:80,size:[.22,.42],y:[2.4,3.5],lane:2.9,speed:.06,when:"night",move:"jelly",beat:2}],edge:[10155263,1624296]}),forest:()=>({grow:[{geo:Qu(2,1.15,2906654,10275898,.055,16752848),at:"top",every:.8,size:[.8,1.2],sway:.09},{geo:tp(4,2074808,10158064),at:"foot",every:1.5,size:[.8,1.3],sway:0},{geo:tp(11,13656106,16763024),at:"foot",every:1.9,size:[.7,1.2],sway:0},{geo:Qu(12,.7,3828260,12115024,.07,0).rotateX(Math.PI*.86).translate(0,0,.32),at:"foot",every:1,size:[.55,.9],sway:.05}],life:[{geo:eh(16747040,16764992),n:240,size:[.13,.2],y:[1.5,3.2],lane:2.9,speed:.4,when:"day",move:"wings",beat:13},{geo:eh(3834111,10150143),n:180,size:[.13,.2],y:[1.5,3.2],lane:2.9,speed:.4,when:"day",move:"wings",beat:12},{geo:ap(2795594,16765498),n:60,size:[.26,.36],y:[2.7,3.4],lane:2,speed:2.2,when:"day",move:"wings",beat:11,flock:3},{geo:eh(8060888,14221296),n:220,size:[.14,.24],y:[1.7,3.3],lane:2.8,speed:.25,when:"night",move:"wings",beat:6},{geo:rt(new Xt(.5,1),un(16771168,1.5)),n:900,size:[.022,.04],y:[.5,3.6],lane:3.6,speed:.1,when:"night",move:"float"}],edge:[15265930,3201184]}),sky:()=>({grow:[{geo:np(3),at:"foot",every:1.1,size:[.55,.85],sway:.015},{geo:np(9),at:"top",every:1.4,size:[.55,.9],sway:.015},{geo:Hb(6),at:"top",every:1.2,size:[.8,1.1],sway:.06}],life:[{geo:ap(16184042,16743002),n:210,size:[.24,.36],y:[2.3,3.4],lane:2.6,speed:1.6,when:"day",move:"wings",beat:6,flock:7},{geo:sp(),n:8,size:[.8,1.15],y:[2.9,3.3],lane:1.3,speed:.6,when:"day",move:"wings",beat:1.3},{geo:Gb(),n:200,size:[.24,.4],y:[2.3,3.5],lane:2.9,speed:.12,when:"night",move:"float"},{geo:Vb(),n:9,size:[.9,1.25],y:[2.75,3.2],lane:1.4,speed:.5,when:"night",move:"wings",beat:1.1}],edge:[16769712,6978815]})},Xb=`attribute vec4 aC; uniform float t,sway,beat,mode; varying vec4 vC; varying vec3 vN,vW;
void main(){ vec3 p=position; vec3 o=instanceMatrix[3].xyz; float ph=o.x*3.1+o.z*5.3;
 if(mode>.5&&mode<1.5){ p.z+=sin(t*beat+ph*.1-p.x*4.)*.09*(.4-p.x); }
 if(mode>1.5&&mode<2.5){ float a=sin(t*beat+float(gl_InstanceID)*2.4)*.75; p.y+=abs(position.z)*sin(a); p.z*=cos(a); }
 if(mode>2.5&&mode<3.5){ float s=1.+.13*sin(t*beat+float(gl_InstanceID)-position.y*1.6); p.xz*=s; p.x+=sin(t*1.1+p.y*3.+float(gl_InstanceID))*.09*min(0.,p.y); }
 p.xz+=sway*abs(position.y)*vec2(sin(t*.9+ph),cos(t*.7+ph)*.5);
 vec4 w=instanceMatrix*vec4(p,1.); vN=normalize(mat3(instanceMatrix)*normal); vW=w.xyz; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`,qb=`uniform float night,dusk; varying vec4 vC; varying vec3 vN,vW;
void main(){ vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.), up=normalize(vec3(0.,${Me.r}.,0.)-vec3(vW.xy,0.)), V=normalize(cameraPosition-vW); float l=.55+.45*dot(N,up),r=pow(1.-abs(dot(N,V)),2.5);
 vec3 d=vC.rgb*(.42+.75*l)+r*.12, n=vC.rgb*(.1+.12*l)*vec3(.6,.8,1.4)+vC.rgb*vC.a*(.75+.6*r); gl_FragColor=vec4(mix(d,n,night)*mix(vec3(1.),vec3(1.15,.88,.72),dusk*.6),1.); }`,lp=(i,e=0,t=1)=>new Jt({uniforms:{...Yi,sway:{value:e},beat:{value:t},mode:{value:i}},vertexShader:Xb,fragmentShader:qb,side:Ut}),nh=class{root=new mt;life=[];edge;look;constructor(e){let[t,n]=Ju[e],r=this.look=Wb[e](),s=new Jt({uniforms:Yi,vertexShader:Jf,fragmentShader:t,side:Ut}),o=new Jt({uniforms:Yi,vertexShader:Zu,fragmentShader:n,side:Ut}),a=[],l=[],c=40,h=Et/c,u=Ki(77);for(let y of th){let v=y.near?1:-1,b=(y.near?zt:Bt)+v*.035;a.push(ju(y.x0,y.x1,To,Ao,b,v));for(let[A,w,C,I]of[[y.x0,y.x1,To-.03,To],[y.x0,y.x1,Ao,Ao+.03],[y.x0-.03,y.x0,To,Ao],[y.x1,y.x1+.03,To,Ao]])l.push(ju(A,w,C,I,b+v*.004,v))}for(let y of an)if(!y.homes&&!["room","council","simulator"].includes(y.id)){let v=y.side==="far",b=St(y,0,.5).z,A=St(y,0,y.d-.5).z;for(let w of[-1,1])a.push(up(y.s,y.s+w*(y.w/2-.03),Math.min(b,A),Math.max(b,A),1.12,y.h-.25,w))}for(let[y,v]of[[-31,-2.4],[2.4,31]])a.push(cp(ju(y,v,1.2,10.2,$e.z1-.06,-1,0)));for(let y of[-1,1])a.push(cp(up(0,y*31.9,$e.z0+1,$e.z1-.5,3.4,10.2,y)));let d=[];for(let y=0;y<c;y++){let v=In(y*h+h/2);for(let b of[-1,1])for(let A of[-1,1]){let w=v+(A<0?-h/2+.14:.3),C=v+(A<0?-.3:h/2-.14);b>0&&d.push(Qf(w,C,yt-3.3,yt+3.3,3.955))}}let f=(y,v)=>{let b=new Ze(Lt(y),v);b.frustumCulled=!1,this.root.add(b)};f(a,s),f(d,o);let m=[];for(let y=0;y<c;y++)m.push(Qf(-Et/2+y*h,-Et/2+(y+1)*h,zt,Bt,.022));f(m,new Jt({uniforms:Yi,vertexShader:Zu,fragmentShader:jf[e].replace("MIDZ",yt.toFixed(2)),side:Ut,transparent:!0,depthWrite:!1,blending:ro})),f(l,this.edge=new rn({side:Ut,toneMapped:!1}));let g=new Ae,x=new Ae;for(let y of r.grow){let v=[];for(let A of th){let w=A.x1-A.x0,C=Math.max(1,Math.round(w/(y.every*1.5)));for(let I=0;I<C;I++){let E=u(),M=A.x0+.15+(w-.3)*(I%2?1-E*E*.5:E*E*.5),k=y.at==="foot"?1.1+u()*.05:3.72,B=y.size[0]+u()*(y.size[1]-y.size[0]),O=cn(M,0,1);g.makeRotationZ(O.a).setPosition(O.x-Math.sin(O.a)*k,O.y+Math.cos(O.a)*k,A.near?zt+.03:Bt-.03),v.push(g.clone().multiply(x.makeRotationY((A.near?0:Math.PI)+(u()-.5)*.5)).multiply(x.makeScale(B*(u()<.5?-1:1),B,B)))}}let b=new Hr(y.geo,lp(0,y.sway),v.length);v.forEach((A,w)=>b.setMatrixAt(w,A)),b.frustumCulled=!1,this.root.add(b)}let p={fish:1,wings:2,jelly:3,float:0};for(let y of r.life){let v=new Hr(y.geo,lp(p[y.move],0,y.beat??1),y.n),b=new Float32Array(y.n*6),A=y.flock??1;v.frustumCulled=!1;let w=[0,0,0,1];for(let C=0;C<y.n;C++){C%A===0&&(w=[u()*Et,y.y[0]+u()*(y.y[1]-y.y[0]),(u()*2-1)*y.lane,u()<.5?-1:1]);let I=A>1?1:0;b.set([w[0]+I*(u()-.5)*A*.22,Math.min(y.y[1],Math.max(y.y[0],w[1]+I*(u()-.5)*.7)),Math.max(-y.lane,Math.min(y.lane,w[2]+I*(u()-.5)*.9)),w[3],y.size[0]+u()*(y.size[1]-y.size[0]),u()*9],C*6)}this.root.add(v),this.life.push({s:y,m:v,x:b})}}step(e,t){this.edge.color.copy(it(this.look.edge[0])).lerp(it(this.look.edge[1]),t);let n=new Ae,r=new Ae,s=new Gt;for(let{s:o,m:a,x:l}of this.life){let c=o.when==="day"?1-Math.min(1,t*2):Math.max(0,t*2-1);if(a.visible=c>.01,!a.visible)continue;let h=o.move==="wings"&&(o.beat??0)>5&&!o.flock?1:.35;for(let u=0;u<o.n;u++){let[d,f,m,g,x,p]=l.subarray(u*6,u*6+6),y=d+g*o.speed*e+h*Math.sin(e*.7+p),v=f+.1*Math.sin(e*.6+p)+h*.12*Math.sin(e*1.7+p*2),b=yt+m+h*.35*Math.sin(e*.45+p),A=cn(In(y),0,1);n.makeRotationZ(A.a).setPosition(A.x-Math.sin(A.a)*v,A.y+Math.cos(A.a)*v,b);let w=o.move==="jelly"||o.move==="float"?p:(g>0?0:Math.PI)-g*h*.35*Math.cos(e*.45+p);a.setMatrixAt(u,n.multiply(r.makeRotationFromEuler(s.set(0,w,o.move==="fish"?.1*Math.sin(e+p):0))).multiply(r.makeScale(x*c,x*c,x*c)))}a.instanceMatrix.needsUpdate=!0}}};function cp(i){let e=i.attributes.aAt;for(let t=0;t<e.count;t++)e.setZ(t,e.getZ(t)/3),e.setW(t,.75+(e.getW(t)-1.2)/3);return i}function up(i,e,t,n,r,s,o){let a=new sn(1,1),l=a.attributes.position,c=new Float32Array(l.count*4),h=cn(i,e-i,0);for(let u=0;u<l.count;u++){let d=t+(l.getX(u)+.5)*(n-t),f=r+(l.getY(u)+.5)*(s-r);l.setXYZ(u,h.x-Math.sin(h.a)*f,h.y+Math.cos(h.a)*f,d),c.set([h.a,o*2,d,f],u*4)}return a.setAttribute("aAt",new pt(c,4)),a}var Yb=i=>{let e=(t,n)=>{let r=Math.min(1,Math.max(0,(i-t)/(n-t)));return r*r*(3-2*r)};return 1-e(5,7.5)+e(18.5,21)},Kb=i=>Math.max(0,1-Math.abs(i-6.4)/1.5)+Math.max(0,1-Math.abs(i-19.2)/1.7),ih=class{constructor(e){this.host=e;e.prepend(this.renderer.domElement),this.renderer.domElement.tabIndex=0,this.scene.background=new Re(131850),this.scene.add(this.model.root,this.hemi,this.sun);let t=(u,d,f,m,g,x,p,y=!1)=>{let v=new Ze(new Pt(u,d,f),y?new rn({color:p}):new fi({color:p,roughness:.8}));v.position.set(m,g,x),this.scene.add(v)},n=$e.height,r=$e.z1-$e.z0,s=($e.z0+$e.z1)/2;t(64,.4,r,0,-.2,s,7041144),t(64,.4,r,0,n+.2,s,8226452);for(let u of[-1,1])t(.4,n,r,u*32.2,n/2,s,5857645),t(30.7,n,.2,u*16.65,n/2,$e.z1+.1,5857645);t(2.6,n-2.9,.2,0,2.9+(n-2.9)/2,$e.z1+.1,5857645);for(let u=$e.z0+3;u<$e.z1;u+=6){t(64,.5,.5,0,n-.2,u,3817804);for(let d of[-16,0,16])t(7,.1,.5,d,n-.5,u,16767392,!0)}for(let[u,d]of[["basic",-9],["scout",9],["hauler",20]]){let f=_f(u);f.position.set(d,0,5),this.scene.add(f)}let o=this.renderer.domElement,a=null;o.onpointerdown=u=>{a=[u.clientX,u.clientY],o.setPointerCapture(u.pointerId),o.focus(),this.walk=!1},o.onpointermove=u=>{a&&(this.yaw+=(u.clientX-a[0])*.004,this.pitch=Math.max(-1.3,Math.min(1.3,this.pitch+(u.clientY-a[1])*.004)),a=[u.clientX,u.clientY])},o.onpointerup=()=>a=null,o.onkeydown=u=>{/^(Key[WASD]|Space|Shift.*|Arrow.*)$/.test(u.code)&&(u.preventDefault(),this.keys.add(u.code),this.walk=!1)},o.onkeyup=u=>void this.keys.delete(u.code),o.onblur=()=>this.keys.clear();let l=performance.now(),c=!0;new IntersectionObserver(u=>c=u[0].isIntersecting).observe(e);let h=u=>{requestAnimationFrame(h);let d=Math.min(.1,(u-l)/1e3);l=u,c&&!this.held&&this.frame(d)};requestAnimationFrame(h)}renderer=new Sl({antialias:!0,preserveDrawingBuffer:!0});scene=new Os;cam=new $t(66,1,.05,900);model=new Xl;hemi=new to(14674165,9077368,1.7);sun=new io(16773853,1.7);plan=Bf(wf([]));dress={};theme="reef";hour=10;play=!0;walk=!0;at={x:20,z:yt};yaw=-1.25;pitch=.1;hop=0;vy=0;keys=new Set;v={x:0,z:0};t=40;onHour=e=>{};held=!1;frame(e){let t=this.renderer.domElement,n=Math.max(1,this.host.clientWidth),r=Math.max(1,this.host.clientHeight),s=Math.min(1.5,devicePixelRatio);(t.width!==Math.floor(n*s)||t.height!==Math.floor(r*s))&&(this.renderer.setPixelRatio(s),this.renderer.setSize(n,r),this.cam.aspect=n/r,this.cam.updateProjectionMatrix()),this.t+=e,this.play&&(this.hour=(this.hour+e*.8)%24,this.onHour(this.hour));let o=this.keys,a=this.walk?.35:+(o.has("KeyW")||o.has("ArrowUp"))-+(o.has("KeyS")||o.has("ArrowDown")),l=+(o.has("KeyD")||o.has("ArrowRight"))-+(o.has("KeyA")||o.has("ArrowLeft")),c=o.has("ShiftLeft")?7:4,h=Math.cos(this.yaw),u=Math.sin(this.yaw),d=1-Math.exp(-12*e);this.v.x+=((l*h-a*u)*c-this.v.x)*d,this.v.z+=((-l*u-a*h)*c-this.v.z)*d,this.walk&&(this.v.x=1.3,this.v.z=(yt-this.at.z)*.5),Hf(this.plan,this.at,this.v.x*e,this.v.z*e),o.has("Space")&&this.hop===0&&(this.vy=4.4),this.hop=Math.max(0,this.hop+this.vy*e),this.vy=this.hop>0?this.vy-9.8*e:0,this.draw()}draw(){let e=Yb(this.hour),t=Bl(this.plan,this.at),n=Gf(this.plan,this.at),r=1.65+this.hop,s=-Math.sin(n.a),o=Math.cos(n.a),a=this.model.mats,l=this.theme!=="none";Yi.t.value=this.t,Yi.night.value=e,Yi.dusk.value=Math.min(1,Kb(this.hour));let c={reef:5941503,forest:6473920,sky:8029951,none:16777215}[this.theme],h=l?e:0;for(let u of[a.matte,a.metal])u.color.setHex(16777215).lerp(new Re(c).multiplyScalar(.42),h);a.glow.color.setHex(16777215).lerp(new Re(c).multiplyScalar(.75),h*.8),this.hemi.intensity=1.7*(1-.38*e),this.sun.intensity=this.hemi.intensity,this.cam.position.set(n.x+s*r,n.y+o*r,this.at.z),this.hemi.position.set(s,o,0),this.sun.position.set(12*o+30*s,-12*s+30*o,18),this.cam.quaternion.setFromAxisAngle(new P(0,0,1),n.a).multiply(new Dt().setFromEuler(new Gt(this.pitch,this.yaw,0,"YXZ")));for(let u of Object.keys(Ju)){u===this.theme&&!this.dress[u]&&this.scene.add((this.dress[u]=new nh(u)).root);let d=this.dress[u];d&&(d.root.visible=u===this.theme,d.root.visible&&d.step(this.t,e))}this.model.sight(t.id,t.s??this.at.x),this.renderer.render(this.scene,this.cam)}shot(e){this.held=!0,this.play=this.walk=!1,this.theme=e.theme,this.hour=e.hour,this.at={x:e.x,z:e.z},this.yaw=e.yaw,this.pitch=e.pitch,this.t=e.t??40,this.hop=0,this.frame(0)}};Object.assign(window,{StationLive:ih,MIDZ:yt,SPANS:th});})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2024 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
