import { computeFisheyeOverscan } from '../optical-math.js';
const frag = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec4 centres, paper, cursor;
vec2 velocity(vec2 p,vec4 v){
  return v.xy+p*v.z+vec2(-p.y,p.x)*v.w;
}
uniform vec2 res, center, shutter;
uniform float edgeX, clockSec, pitch, lens, yaw, focus, strength, moire, roll, direct, defocus, sensor;
out vec4 outColor;
vec3 tap(vec2 uv){return texture(source,uv).rgb;}
void main(){
  vec2 p=(vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res-0.5);
  if(direct>1.5){
    const vec2 frame=vec2(1440.,1080.);
    vec2 a=(p+.5)*frame-centres.xy, b=(p+.5)*frame-centres.zw;
    float w=smoothstep(-155.,155.,length(a)-length(b));
    vec2 travel=mix(velocity(a,paper),velocity(b,cursor),w);
    travel*=min(1.,36./max(.01,length(travel)));
    vec3 rgb=vec3(0.);
    for(int i=-8;i<=8;i++){
      float u=float(i)/16.;
      rgb+=tap(p+.5+travel*u/frame)*(1.-abs(u));
    }
    outColor=vec4(rgb/12.5,1.);
    return;
  }
  if(direct>0.5){
    outColor=vec4(tap(p+.5),1.);
    return;
  }
  if((p.x+.5)*1440.>edgeX){
    outColor=vec4(tap(p/1.25+.5),1.);
    return;
  }
  vec2 a=p*vec2(1.,.75);
  float r=length(a);
  vec2 q=p*(1.+lens*r*r)/(1.+yaw*a.x+.017*sensor*a.y*min(1.,max(0.,edgeX-1440.)/360.));
  vec2 uv=.5+q/1.25;
  vec2 ray=q*vec2(1440.,1080.);
  mat2 invRot=mat2(cos(roll),-sin(roll),sin(roll),cos(roll));
  vec2 pixel=(invRot*ray/pitch+center)*vec2(1.01,1.04);
  float offAxis=abs(a.y-.048*a.x);
  float blur=defocus+focus*(1.25*pow(clamp(offAxis*2.57+.36*r*r,0.,1.),2.25)+.48*r*r);
  vec2 dr=(.7*sensor+blur)*.96/vec2(1800.,1350.);
  vec2 travel=shutter/vec2(1800.,1350.);
  vec3 c=tap(uv);
  for(int i=0;i<16;i++){
    float j=float(i),w=(j+.5)/16.;
    float theta=j*2.399963;
    vec2 d=dr*sqrt(w)*vec2(cos(theta),sin(theta));
    c+=tap(uv+d+travel*(fract(j*.3125)-.46875));
  }
  c/=17.;
  vec2 ab=(r*.0025+.00014)*q;
  float edge=.31*sensor*exp(-.37*blur-.22*length(shutter));
  c.r=mix(c.r,tap(uv+ab).r,edge);
  c.b=mix(c.b,tap(uv-ab).b,edge);
  const float tau=6.2831853;
  vec2 footprint=fwidth(pixel);
  float still=exp(-.11*length(shutter));
  float clear=exp(-.69*blur)*still;
  vec2 visibility=(1.-smoothstep(vec2(.23),vec2(.54),footprint))*clear;
  float fine=1.-smoothstep(.115,.20,footprint.x);
  vec3 phosphor=cos(tau*(pixel.x-vec3(.16667,.5,.83333)));
  float rows=cos(tau*pixel.y);
  vec3 mask=(.34*phosphor-.096*fine*cos(tau*3.*pixel.x))*visibility.x;
  mask-=(.152*rows+.025*fine*cos(tau*2.*pixel.y))*visibility.y;
  float luma=dot(c,vec3(.213,.715,.072));
  c+=strength*mask*(c*.83+.032)*(1.-.17*luma);
  vec2 glass=pixel*.013;
  float fan=glass.x*.61+glass.y*.18+2.88*q.x*q.x-1.24*q.y*q.x;
  float bend=glass.y*2.35-glass.x*.29+3.8*q.x*q.x+2.8*q.y*q.y;
  float ridge=sin(tau*bend);
  float wide=cos(tau*(.32*bend+.17*fan));
  vec3 silk=cos(tau*(fan+.28*bend+vec3(.14,.47,.81)));
  float envelope=exp(-.32*blur-.041*length(shutter))*smoothstep(1.18,2.8,pitch);
  vec3 bands=silk*(.048+.024*wide)+ridge*vec3(.038,.017,.041)+.035*wide;
  c+=strength*moire*envelope*bands*(.064+.49*c);
  float tick=floor(clockSec*30.+.5);
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))+tick*.017))-.5;
  float scan=cos(14.*q.y+3.2*q.x+q.x*q.x+.021*center.y);
  float band=smoothstep(.5,1.,scan)*smoothstep(1.4,4.25,pitch);
  c*=mix(vec3(1.),vec3(.966,.99,1.012)*(1.041-.48*r*r),sensor);
  c*=1.-band*strength*vec3(.045,.073,.04);
  c+=sensor*vec3(.001,.008,.011);
  float grain=fract(sin(dot(floor(gl_FragCoord.xy*.58),vec2(7.73,41.316))+tick*.017)*43758.5)-.5;
  c+=grain*sensor*.018;
  c+=sensor*(vec3(.016,.022,.032)*pow(max(0.,.57-a.y-a.x*.37),2.55)+.031*noise);
  outColor=vec4(c,1.);
}`;
function screenLens(canvas, w, h) {
  canvas.width = w;
  canvas.height = h;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  const plate = document.createElement('canvas'),
    raw = document.createElement('canvas');
  plate.width = Math.round(w * 1.25);
  plate.height = Math.round(h * 1.25);
  raw.width = w;
  raw.height = h;
  const scene = plate.getContext('2d', { alpha: false }),
    hero = raw.getContext('2d', { alpha: false });
  if (!gl) {
    const c = canvas.getContext('2d');
    return {
      scene,
      hero,
      flushFirstFrame() {},
      finish: (_, view) => (view ? c.drawImage(plate, -w / 8, -h / 8) : c.drawImage(raw, 0, 0)),
    };
  }
  const prog = gl.createProgram();
  function shader(kind, src) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
    void main(){vec2 xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(xy,0.,1.);}`,
  );
  shader(gl.FRAGMENT_SHADER, frag);
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const textures = [0, 1].map(() => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const k of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return tex;
  });
  const loc = Object.fromEntries(
    'res center edgeX clockSec pitch lens yaw focus strength moire roll direct shutter defocus sensor centres paper cursor'
      .split(' ')
      .map((k) => [k, gl.getUniformLocation(prog, k)]),
  );
  gl.uniform2f(loc.res, w, h);
  function finish(t, view, p, exposure) {
    if (exposure) for (const [k, v] of Object.entries(exposure)) gl.uniform4fv(loc[k], v);
    const [
      x,
      y,
      z,
      angle = 0,
      skew = 0,
      depth = 0,
      fish = 0,
      defocus = 0,
      vx = 0,
      vy = 0,
      sensor = 1,
      edgeX = 1800,
    ] = view || [0, 0, 1];
    gl.bindTexture(gl.TEXTURE_2D, textures[view ? 0 : 1]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, view ? plate : raw);
    gl.uniform2f(loc.center, x, y);
    gl.uniform2f(loc.shutter, vx, vy);
    const warp = (computeFisheyeOverscan(fish) - 1) * 1.25;
    for (const [k, v] of Object.entries({
      edgeX,
      clockSec: t,
      pitch: z,
      defocus,
      roll: angle,
      yaw: skew,
      focus: p.focus * depth,
      lens: warp,
      strength: p.rgb * sensor,
      sensor,
      moire: p.moire ?? 1,
      direct: view ? 0 : exposure ? 2 : 1,
    }))
      gl.uniform1f(loc[k], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function flushFirstFrame() {
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  return { scene, hero, finish, flushFirstFrame };
}
export { screenLens };
