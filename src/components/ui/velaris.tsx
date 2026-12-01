import { useEffect, useRef, type ReactNode } from 'react'

const vertexShaderGLSL = `
attribute vec2 position;
varying vec2 vUv;
void main(){vUv=position*0.5+0.5;gl_Position=vec4(position,0.0,1.0);}
`
const fragmentShaderGLSL = `
precision highp float;
varying vec2 vUv;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_grain;
uniform vec3 u_colors[4];
uniform vec3 u_bg;
vec3 permute(vec3 x){return mod(((x*34.0)+1.0)*x,289.0);}
float snoise(vec2 v){
 const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
 vec2 i=floor(v+dot(v,C.yy));
 vec2 x0=v-i+dot(i,C.xx);
 vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
 vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.0);
 vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));
 vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);
 m=m*m;m=m*m;
 vec3 x=2.0*fract(p*C.www)-1.0;
 vec3 h=abs(x)-0.5;vec3 ox=floor(x+0.5);vec3 a0=x-ox;
 m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
 vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;
 return 130.0*dot(m,g);
}
void main(){
 vec2 uv=vUv;float ratio=u_resolution.x/u_resolution.y;
 vec2 p=uv-0.5;p.x*=ratio;float t=u_time*0.1;
 float n1=snoise(p*0.4+vec2(t*0.2,-t*0.3));
 float n2=snoise(p*0.55+vec2(-t*0.15,t*0.25)+n1*0.25);
 float n3=snoise(p*0.75+vec2(t*0.1,-t*0.2)+n2*0.2);
 vec3 col=u_bg;float dist=length(p)*1.5;
 float vignette=1.0-smoothstep(0.3,1.2,dist);
 col=mix(col,u_colors[0],smoothstep(-0.2,0.5,n1)*0.85);
 col=mix(col,u_colors[1],smoothstep(-0.1,0.6,n2)*0.7);
 col=mix(col,u_colors[2],smoothstep(-0.3,0.4,n3)*0.6);
 col=mix(col,u_colors[3],smoothstep(0.0,0.7,n1*n2)*0.5);
 float glow=(1.0-smoothstep(0.0,0.8,dist))*0.3;col+=u_colors[1]*glow;
 col=mix(col*0.2,col,vignette);
 float grain=fract(sin(dot(uv,vec2(12.9898,78.233)))*43758.5453+u_time);
 col+=(grain-0.5)*u_grain*0.1;gl_FragColor=vec4(col,1.0);
}
`
export interface VelarisProps {
 bg?: string
 colors?: string[]
 speed?: number
 grain?: number
 height?: string
 className?: string
 children?: ReactNode
}
const DEFAULT_COLORS = ['#86efac', '#4ade80', '#059669', '#000000']
const hexToRgb = (hex: string) => {
 const value = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '000000'
 return [0, 2, 4].map(offset => parseInt(value.slice(offset, offset + 2), 16) / 255)
}

export default function Velaris({ bg = '#000000', colors = DEFAULT_COLORS, speed = 2, grain = 0.3, height = '100vh', className = '', children }: VelarisProps) {
 const canvasRef = useRef<HTMLCanvasElement>(null)
 const containerRef = useRef<HTMLDivElement>(null)
 useEffect(() => {
  const canvas = canvasRef.current
  const container = containerRef.current
  if (!canvas || !container) return
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false })
  if (!gl) return
  const shaders: WebGLShader[] = []
  const program = gl.createProgram()
  if (!program) return
  let buffer: WebGLBuffer | null = null
  const dispose = () => {
   if (buffer) gl.deleteBuffer(buffer)
   gl.deleteProgram(program)
   shaders.forEach(shader => gl.deleteShader(shader))
  }
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShaderGLSL], [gl.FRAGMENT_SHADER, fragmentShaderGLSL]] as const) {
   const shader = gl.createShader(type)
   if (!shader) { dispose(); return }
   shaders.push(shader)
   gl.shaderSource(shader, source)
   gl.compileShader(shader)
   if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { dispose(); return }
   gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return }
  gl.useProgram(program)
  buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW)
  const pos = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(pos)
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)
  const res = gl.getUniformLocation(program, 'u_resolution')
  const time = gl.getUniformLocation(program, 'u_time')
  gl.uniform1f(gl.getUniformLocation(program, 'u_grain'), grain)
  gl.uniform3fv(gl.getUniformLocation(program, 'u_bg'), hexToRgb(bg))
  gl.uniform3fv(gl.getUniformLocation(program, 'u_colors[0]'), new Float32Array(Array.from({ length: 4 }, (_, i) => hexToRgb(colors[i] || DEFAULT_COLORS[i])).flat()))
  let raf = 0
  let elapsed = 0
  let lastTime: number | null = null
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const draw = () => {
   if (!canvas.width || !canvas.height || gl.isContextLost()) return
   gl.uniform2f(res, canvas.width, canvas.height)
   gl.uniform1f(time, elapsed * speed)
   gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const render = (now: number) => {
   if (lastTime !== null) elapsed += Math.min((now - lastTime) / 1000, 0.1)
   lastTime = now
   draw()
   raf = requestAnimationFrame(render)
  }
  const syncAnimation = () => {
   cancelAnimationFrame(raf)
   lastTime = null
   draw()
   if (!motion.matches && !document.hidden && !gl.isContextLost()) raf = requestAnimationFrame(render)
  }
  const resize = () => {
   const dpr = Math.min(window.devicePixelRatio || 1, 2)
   canvas.width = Math.round(container.clientWidth * dpr)
   canvas.height = Math.round(container.clientHeight * dpr)
   gl.viewport(0, 0, canvas.width, canvas.height)
   draw()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(container)
  resize()
  syncAnimation()
  motion.addEventListener('change', syncAnimation)
  document.addEventListener('visibilitychange', syncAnimation)
  const lost = () => cancelAnimationFrame(raf)
  canvas.addEventListener('webglcontextlost', lost)
  return () => {
   ro.disconnect()
   cancelAnimationFrame(raf)
   motion.removeEventListener('change', syncAnimation)
   document.removeEventListener('visibilitychange', syncAnimation)
   canvas.removeEventListener('webglcontextlost', lost)
   dispose()
  }
 }, [bg, colors, speed, grain])
 return <div ref={containerRef} style={{ height }} className={`velaris ${className}`}>
  <canvas ref={canvasRef} aria-hidden="true" />
  {children && <div className="velaris-content">{children}</div>}
 </div>
}
