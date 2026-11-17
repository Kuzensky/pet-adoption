/** Inspect bounded image headers before a decoder allocates pixels. */
export function imageDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length >= 24 && bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    return { width:view.getUint32(16),height:view.getUint32(20) };
  }
  if (bytes.length<12 || bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255) return null;
  let i=2;
  while(i+9<bytes.length) {
    if(bytes[i]!==255) return null;
    const marker=bytes[i+1];
    if(marker===0xda || marker===0xd9) return null;
    const size=(bytes[i+2]<<8)|bytes[i+3];
    if(size<2 || i+size+2>bytes.length) return null;
    if([0xc0,0xc1,0xc2].includes(marker)) return {width:(bytes[i+7]<<8)|bytes[i+8],height:(bytes[i+5]<<8)|bytes[i+6]};
    i+=size+2;
  }
  return null;
}
