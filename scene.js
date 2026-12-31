// Positive Z points down the road. Batch the entire scene in one draw.
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
const ctx = gl ? null : canvas.getContext('2d');
const data = new Float32Array(300000);
let count, focal, camera, height, horizon;
const fog = [238, 128, 163];

if (gl) {
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec3 p, rgb;
    varying lowp vec3 color;
    void main(){
      gl_Position = vec4(p.xy, p.z * 1.001 - 0.2, p.z);
      color = rgb / 255.;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    varying lowp vec3 color;
    void main(){gl_FragColor = vec4(color,1.);}`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [i, name] of ['p','rgb'].entries()) {
    const attr = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, 24, i * 12);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
}

function begin(state) {
  const scale = Math.min(devicePixelRatio, 1.75);
  const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  camera = state.x * .46;
  height = 3.45 + state.jump * .24;
  horizon = .34;
  focal = Math.min(h * .8, w * 1.02);
  height *= h * .8 / focal;
  count = 0;
}

function triangle(a,b,c,ink,light=1) {
  const haze = Math.min(.87, Math.max(0, (a[2]+b[2]+c[2])/3 - 14) / 110);
  const r = (ink >> 16) * light * (1-haze) + fog[0]*haze;
  const g = ((ink >> 8)&255) * light * (1-haze) + fog[1]*haze;
  const blue = (ink&255) * light * (1-haze) + fog[2]*haze;
  for (const p of [a,b,c]) {
    const depth = p[2]+7;
    data[count++] = (p[0]-camera)*2*focal/canvas.width;
    data[count++] = (p[1]-height)*2*focal/canvas.height + (1-2*horizon)*depth;
    data[count++] = depth;
    data[count++] = r;
    data[count++] = g;
    data[count++] = blue;
  }
}

function finish() {
  if (gl) {
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0,count), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, count/6);
    return;
  }
  // Software projection for browsers with hardware acceleration disabled.
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const faces = [];
  for (let i=0; i<count; i+=18) {
    if (Math.min(data[i+2],data[i+8],data[i+14]) > .1) faces.push(i);
  }
  const depth = i => data[i+2]+data[i+8]+data[i+14];
  faces.sort((a,b) => depth(b)-depth(a));
  for (const i of faces) {
    ctx.fillStyle = 'rgb('+data[i+3]+','+data[i+4]+','+data[i+5]+')';
    ctx.beginPath();
    for (let j=i; j<i+18; j+=6) {
      ctx.lineTo((1+data[j]/data[j+2])*canvas.width/2,(1-data[j+1]/data[j+2])*canvas.height/2);
    }
    ctx.fill();
  }
}

function quad(a,b,c,d,color,light=1) {
  triangle(a,b,c,color,light);
  triangle(a,c,d,color,light);
}

function plane(x,y,z,w,d,color) {
  quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],color);
}

function box(x,y,z,w,h,d,color,taper=1) {
  function corners(k,v) {
    const a=w*k/2, b=d*k/2;
    return [[x-a,v,z-b],[x+a,v,z-b],[x+a,v,z+b],[x-a,v,z+b]];
  }
  const base=corners(1,y), top=corners(taper,y+h);
  quad(...top,color);
  for (let i=0; i<4; i++) {
    const j=(i+1)%4;
    quad(base[i],base[j],top[j],top[i],color,[.79,.59,.68,.94][i]);
  }
}

function palm(x,z) {
  const y=4.6+Math.sin(x)*.6;
  box(x,-1,z,.38,y+1,.38,0x412652,.45);
  for (let i=0; i<8; i++) {
    const a=i*Math.PI/4+x, dx=Math.cos(a), dz=Math.sin(a);
    const mid=[x+dx*1.3,y+1,z+dz*1.3];
    const tip=[x+dx*2.7,y-.7+Math.cos(i),z+dz*2.7];
    for (const s of [-.5,.5]) {
      const edge=[mid[0]+dz*s,y+.48,mid[2]-dx*s];
      triangle([x,y,z],mid,edge,0x236173,s>0?1.2:.7);
      triangle(mid,edge,tip,0x193558);
    }
  }
}

function road(distance) {
  for (const s of [-1,1]) {
    for (let i=0; i<13; i++) {
      const x=s*(12+i*7), y=4+12*Math.abs(Math.sin(i*4+s)), z=62+i%3*9;
      const peak=[x,y,z];
      triangle([x-15,-1,z],peak,[x+3,-1,z-12],0x59306d);
      triangle([x+15,-1,z],peak,[x+3,-1,z-12],0x27224d);
    }
  }
  for (let i=0; i<32; i++) {
    const z=i*4-distance%4-4;
    if (z < -4.95) continue;
    const stripe=(i+Math.floor(distance/4))%2;
    plane(0,-.8,z,260,4.01, stripe?0x914590:0x844595);
    plane(0,0,z,10,4.01,stripe?0x252444:0x282747);
    plane(0,.008,z,10,.038,0x514170);
    for (const s of [-1,1]) {
      plane(s*1.5,.012,z,.075,2.1,0xcbbbe3);
      plane(s*4.56,.012,z,.1,4,0x67f9ee);
      box(s*4.94,0,z,.28,.21,4,stripe?0xff5192:0xffdeab);
      if (!stripe) {
        box(s*5.3,-.8,z,.17,1.65,.2,0x372654);
        box(s*5.3,.85,z,.2,.19,.23,0x74fff9);
      }
    }
  }
  for (let i=0; i<8; i++) {
    const z=i*14+5-distance%14;
    if (z>-3) {
      palm(-7.4,z);
      palm(8,z+4);
    }
  }
}

function car(x,y) {
  plane(x,.027,0,2.16,3.1,0x14122e);
  for (const side of [-.87,.87]) {
    for (const z of [-.88,.88]) box(x+side,y+.03,z,.32,.53,.59,0x151432);
  }
  box(x,y+.22,0,2,.47,2.88,0x00d7ce,.94);
  box(x,y+.69,.17,1.72,.55,1.65,0x30265a,.72);
  box(x,y+1.24,.17,1.28,.06,1.2,0x83fff4);
  box(x,y+.36,-1.45,1.94,.3,.09,0x292046);
  for (const s of [-1,1]) {
    box(x+s*.61,y+.43,-1.51,.59,.15,.05,0xff315b);
    box(x+s*.61,y+.5,-1.54,.53,.04,.03,0xffefb3);
    box(x+s*.7,y+.69,-1.19,.1,.23,.14,0x202046);
    box(x+s*.65,y+.24,-1.48,.32,.08,.1,0x93ffff);
  }
  box(x,y+.9,-1.19,2.18,.09,.3,0x4ffff2);
  box(x,y+.42,-1.515,.41,.14,.02,0xffdb86);
}

function ring(x,z,time) {
  const angle=.67*Math.sin(time*4+z*.12);
  const point=(i,r) => {
    const a=i*Math.PI/8, dx=Math.cos(a)*r;
    return [x+dx*Math.cos(angle),1.04+Math.sin(a)*r,z+dx*Math.sin(angle)];
  };
  for(let i=0; i<16; i++) {
    quad(point(i,.52),point(i+1,.52),point(i+1,.29),point(i,.29),i<8?0xfff695:0xffae17);
  }
}

function barrier(x,z) {
  box(x,0,z,2.36,1.18,.76,0xff395f,.95);
  box(x,.18,z-.4,2.26,.78,.04,0x3c1c40);
  for (let i=-1; i<=1; i++) {
    const a=x+i*.65;
    quad([a-.32,.21,z-.43],[a,.21,z-.43],[a+.32,.93,z-.43],[a,.93,z-.43],0xffcd65);
  }
  box(x,1.18,z,2.23,.08,.67,0xffbaa9);
}

function render(state) {
  begin(state);
  road(state.distance);
  for (const item of state.items) {
    if (item.block) barrier(item.x,item.z);
    else ring(item.x,item.z,state.time);
  }
  car(state.x,state.jump);
  for (const p of state.sparks) box(p.x,p.y,p.z,.12,.12,.12,p.color);
  finish();
}
