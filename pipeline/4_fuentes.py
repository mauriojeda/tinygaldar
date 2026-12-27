import glob,os
from fontTools.ttLib import TTFont
from fontTools import subset
JP="ガルダザーンゴヒュドォ漫写墨"
def cm(f): return set(TTFont(f).getBestCmap())
D="node_modules/@fontsource/%s/files/"
for pk,w,out in (("reggae-one","400","reggae"),("zen-kaku-gothic-new","500","zen500"),("zen-kaku-gothic-new","700","zen700")):
    fs=sorted(glob.glob((D%pk)+f"*{w}*.woff2")); lat=(D%pk)+f"{pk}-latin-{w}-normal.woff2"
    print(out,"faltan:",[c for c in "áéíóúñÁÉÍÓÚÑ¿¡·–←" if ord(c) not in cm(lat)])
    os.system(f"cp {lat} public/fuentes/{out}.woff2")
    if pk!="reggae-one": continue
    need=set(map(ord,JP));k=0
    for f in fs:
        if f==lat: continue
        hit=need&cm(f)
        if hit:
            need-=hit; subset.main([f,"--unicodes="+",".join("%x"%h for h in hit),"--flavor=woff2",f"--output-file=public/fuentes/{out}-jp{k}.woff2"]); print(k,"".join(map(chr,hit))); k+=1
    print("sin glifo",[chr(x) for x in need])
