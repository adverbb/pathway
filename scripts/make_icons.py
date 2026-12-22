"""Render the Pathway mark as installable PNG icons using only the standard library."""
import math, struct, zlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]/"icons";root.mkdir(exist_ok=True)
def chunk(tag,data):return struct.pack("!I",len(data))+tag+data+struct.pack("!I",zlib.crc32(tag+data)&0xffffffff)
def distance(x,y,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-(a[0]+t*dx),y-(a[1]+t*dy))
for size in (192,512):
    rows=[]
    for y in range(size):
        row=bytearray([0])
        for x in range(size):
            u,v=(x+.5)*64/size,(y+.5)*64/size
            stroke=min(distance(u,v,(20,44),(44,20)),distance(u,v,(26,20),(44,20)),distance(u,v,(44,20),(44,38)))
            alpha=max(0,min(1,(3-stroke)*size/64+.5))
            bg=(220,235,183);fg=(39,72,49)
            row.extend(round(bg[i]*(1-alpha)+fg[i]*alpha) for i in range(3))
        rows.append(row)
    png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack("!2I5B",size,size,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows),9))+chunk(b"IEND",b"")
    (root/f"icon-{size}.png").write_bytes(png)
