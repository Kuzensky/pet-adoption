import { describe,expect,it } from 'vitest';
import { imageDimensions } from '../supabase/functions/_shared/image-dimensions';
describe('bounded upload image headers',()=>{
  it('reads PNG dimensions from a sliced byte buffer correctly',()=>{
    const buffer=new Uint8Array(40),bytes=buffer.subarray(8,32);
    bytes.set([137,80,78,71]);const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    view.setUint32(16,800);view.setUint32(20,600);
    expect(imageDimensions(bytes)).toEqual({width:800,height:600});
  });
  it('rejects unsupported and truncated image inputs before decoding',()=>{
    expect(imageDimensions(new Uint8Array())).toBeNull();
    expect(imageDimensions(new Uint8Array([255,216,255,192,0,30]))).toBeNull();
    expect(imageDimensions(new TextEncoder().encode('<svg>not a JPEG</svg>'))).toBeNull();
  });
});
