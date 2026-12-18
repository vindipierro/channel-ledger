// Run with Node 22+ from the repository root. Coordinates use a 16px grid.
import {deflateSync, crc32} from 'node:zlib'
import {writeFileSync} from 'node:fs'

function pixel(x,y) {
  function rounded(left,top,right,bottom,r) {
    const dx=Math.max(left+r-x,0,x-right+r)
    const dy=Math.max(top+r-y,0,y-bottom+r)
    return dx*dx+dy*dy<=r*r
  }
  if(!rounded(0,0,16,16,4.1))return null
  const t=(x+2*y)/48
  const purple=[125-53*t,102-53*t,249-48*t]
  if(rounded(2.5,3.25,13.5,5.5,.85))return [142,255,220]
  if(rounded(6,8,10,9.25,.625))return purple
  if(rounded(3.5,6.4,12.5,11.8,1.4) ||
     (x>=5 && y>=11 && y<=13.8 && x+1.35*y<23.63))return [255,255,255]
  return purple
}

function int(n) {
  const b=Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}
function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type),data])
  return Buffer.concat([int(data.length),body,int(crc32(body))])
}
for(const size of [16,32,48,128]){
  const raw=Buffer.alloc(size*(1+4*size))
  let offset=0
  for(let y=0;y<size;y++){
    offset++ // PNG filter None
    for(let x=0;x<size;x++){
      const sum=[0,0,0]
      let hits=0
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const rgb=pixel((x+(i+.5)/8)*16/size,(y+(j+.5)/8)*16/size)
        if(!rgb)continue
        hits++
        for(let k=0;k<3;k++)sum[k]+=rgb[k]
      }
      for(const value of sum)raw[offset++]=Math.round(value/(hits||1))
      raw[offset++]=Math.round(255*hits/64)
    }
  }
  const header=Buffer.concat([int(size),int(size),Buffer.from([8,6,0,0,0])])
  writeFileSync('icons/'+size+'.png',Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))
  ]))
}
