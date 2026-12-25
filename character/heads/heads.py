# Builds the two invented heads (boy, mom) from the CC0 MakeHuman model: mesh + painted texture, in the game's own coordinates.
import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils.bvhtree import BVHTree
who=sys.argv[-1]; MOM=who=='mom'; OUT=S+'heads/'; os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='bl_ext.blender_org.mpfb')
d=TS.get_default_macro_info_dict(); d.update(gender=0.0 if MOM else 1.0,age=.5 if MOM else .15,muscle=.5,weight=.62 if MOM else .5,proportions=.6,height=.5); d['race']={'asian':.45,'caucasian':.55,'african':0.0}
o=HS.create_human(macro_detail_dict=d); bpy.context.view_layer.update()
T={}
def t(p,w): T[p]=w
def lr(p,w): t(p%'l' if '%s' in p else p,w); t(p%'r',w)
E='expression/units/caucasian/'
lr('eyes/%s-eye-scale-incr',1.35 if not MOM else .85); lr('cheek/%s-cheek-volume-incr',.3 if not MOM else .25); lr('eyes/%s-eye-height2-incr',.25)
if MOM:
    for s in ('left','right'): t(E+f'eyebrows-{s}-down',.75); t(E+f'eyebrows-{s}-extern-up',.45); t(E+f'eye-{s}-opened-up',.75); t(E+f'nose-{s}-elevation',.4)
    t(E+'mouth-open',.6); t('chin/chin-width-decr',.45); t('nose/nose-scale-horiz-decr',.35); lr('cheek/%s-cheek-bones-incr',.3); t(E+'mouth-retraction',.25); t('head/head-round',.4); t('mouth/mouth-upperlip-volume-incr',.4); t('mouth/mouth-lowerlip-volume-incr',.4); t('neck/neck-scale-horiz-decr',.2)
else:
    t('head/head-round',.25); t('nose/nose-scale-vert-decr',.12); t('nose/nose-scale-horiz-decr',.12); t('mouth/mouth-scale-horiz-decr',.25); t('chin/chin-height-decr',.15); t('nose/nose-point-up',.1); t('nose/nose-volume-decr',.1); t(E+'mouth-corner-puller',.6); t('mouth/mouth-trans-up',.55); t('mouth/mouth-upperlip-volume-incr',.2); t('chin/chin-width-decr',.35); lr('ears/%s-ear-wing-incr',.3); t('neck/neck-scale-horiz-decr',.35)
    for s in ('left','right'): t(E+f'eyebrows-{s}-up',.25); t(E+f'eye-{s}-opened-up',.05)
n=len(o.data.vertices); D=np.zeros((n,3))
for p,w in T.items(): D+=target(TD+p+'.target.gz',n)*w
blink=sum(target(TD+E+f'eye-{q}-closure.target.gz',n) for q in ('left','right')); set_delta(o,D); bpy.context.view_layer.update(); W=coords(o)
vg={g.name:g.index for g in o.vertex_groups}; grp=lambda name:np.array([any(g.group==vg[name] for g in v.groups) for v in o.data.vertices])
eyeL=W[grp('joint-l-eye')].mean(0); eyeR=W[grp('joint-r-eye')].mean(0); neck=W[grp('joint-neck')].mean(0); body=grp('body')
head=body&(W[:,2]>neck[2]-.05)&(abs(W[:,0])<.12)
ear=np.zeros(n,bool)
for s in 'lr': q=np.linalg.norm(target(TD+f'ears/{s}-ear-scale-incr.target.gz',n),axis=1); ear|=q>.12*q.max()
hv=W[body&(W[:,2]>eyeL[2]-.2)&(abs(W[:,0])<.12)]; top=hv[:,2].max()
fr=W[head&(abs(W[:,0])<.012)&(W[:,2]<eyeL[2]-.06)]; ym=fr[:,1].min(); chin=fr[fr[:,1]<ym+.02][:,2].min()
print('eye',eyeL,'top',top,'chin',chin,'neck',neck)
b4=set(bpy.data.objects); 
def add(p,ty):
    b=set(bpy.data.objects); HS.add_mhclo_asset(A+p,o,asset_type=ty,subdiv_levels=0); return next(x for x in bpy.data.objects if x not in b and x.type=='MESH')
eyes=add('eyes/low-poly/low-poly.mhclo','Eyes'); brow=add('eyebrows/eyebrow00%d/eyebrow00%d.mhclo'%(1,1),'Eyebrows'); lash=add('eyelashes/eyelashes02/eyelashes02.mhclo','Eyelashes')
teeth=add('teeth/teeth_base/teeth_base.mhclo','Teeth') if MOM else None
HN='braid01' if MOM else 'short02'; hairo=add(f'hair/{HN}/{HN}.mhclo','Hair')
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
def tris(ob,sub=0,mask=None):
    for m in list(ob.modifiers): ob.modifiers.remove(m)
    if mask is not None: g=ob.vertex_groups.new(name='keep_'); g.add([int(i) for i in np.where(mask)[0]],1,'REPLACE'); m=ob.modifiers.new('k','MASK'); m.vertex_group=g.name; globals().__setitem__('KH',g.name)
    if sub: m=ob.modifiers.new('s','SUBSURF'); m.levels=sub
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); me.transform(ob.matrix_world); me.calc_loop_triangles()
    P=np.array([v.co for v in me.vertices]); N=np.array([v.normal for v in me.vertices]); L=np.array([l.vertex_index for l in me.loops]); U=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',U); U=U.reshape(-1,2); F=np.array([q.loops for q in me.loop_triangles])
    return P,N,L,U,F
wr=W[grp('joint-l-hand')].mean(0); hm=body&(W[:,0]>wr[0]-.012)&(W[:,2]>wr[2]-.2)&(W[:,2]<wr[2]+.1); hd=tris(o,0,hm); an=W[grp('joint-l-ankle')].mean(0); fm=body&(W[:,0]>0)&(W[:,2]<an[2]+.035); ft=tris(o,1,fm); sk=tris(o,1,head); hr=tris(hairo); ey=tris(eyes,1); br=tris(brow); la=tris(lash); te=tris(teeth) if MOM else None
J=lambda q:W[grp('joint-l-'+q)].mean(0)
set_delta(o,D+blink*(1.25 if MOM else 1.2)); bpy.context.view_layer.update()
def posed(mask):
    for m in list(o.modifiers): o.modifiers.remove(m)
    m=o.modifiers.new('k','MASK'); m.vertex_group=KH; m=o.modifiers.new('s','SUBSURF'); m.levels=1; dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); return np.array([v.co for v in me.vertices])
SB=posed(head); set_delta(o,D); bpy.context.view_layer.update(); assert len(SB)==len(sk[0])
def img(path): 
    im=bpy.data.images.load(path); a=np.empty(len(im.pixels),dtype=np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1],im.size[0],4)
def tex_of(ob,skip='normal'):
    for ms in ob.material_slots:
        for nd in ms.material.node_tree.nodes:
            if nd.type=='TEX_IMAGE' and nd.image and skip not in nd.image.name.lower(): return img(bpy.path.abspath(nd.image.filepath))
skin=img(glob.glob(A+'skins/%s/*.png'%('middleage_asian_female' if MOM else 'young_asian_male'))[0]); H,Wd=skin.shape[:2]; print('skin',skin.shape)
P,N,L,U,F=sk
bv=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(int(x) for x in L[f]) for f in F])
# paint brows and lash line straight onto the skin, so no see-through cards are needed
def splat(src,texture,col,gain,samples,only=None):
    p,_,l,u,f=src; h,w=texture.shape[:2]; rng=np.random.default_rng(1); a=p[l[f[:,0]]];b=p[l[f[:,1]]];c=p[l[f[:,2]]]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1); k=rng.choice(len(f),samples,p=ar/ar.sum()); r=rng.random((samples,2)); s=np.sqrt(r[:,0]); q=np.stack([1-s,s*(1-r[:,1]),s*r[:,1]],1)
    pos=q[:,:1]*a[k]+q[:,1:2]*b[k]+q[:,2:]*c[k]; uv=q[:,:1]*u[f[k,0]]+q[:,1:2]*u[f[k,1]]+q[:,2:]*u[f[k,2]]; al=texture[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1),3]
    M=np.zeros((H,Wd),np.float32); C=np.zeros((H,Wd),np.float32)
    for i in np.where(al>.05)[0]:
        co,_,fi,dist=bv.find_nearest(Vector(pos[i]))
        if fi is None or (only and dist>only): continue
        A3=[P[L[x]] for x in F[fi]]; v0=A3[1]-A3[0]; v1=A3[2]-A3[0]; v2=np.array(co)-A3[0]; d00=v0@v0;d01=v0@v1;d11=v1@v1;d20=v2@v0;d21=v2@v1; dn=d00*d11-d01*d01; v=(d11*d20-d01*d21)/dn; w_=(d00*d21-d01*d20)/dn; z=(1-v-w_)*U[F[fi][0]]+v*U[F[fi][1]]+w_*U[F[fi][2]]; y,x=int(z[1]*H),int(z[0]*Wd)
        if 0<=y<H and 0<=x<Wd: M[y,x]+=al[i]; C[y,x]+=1
    from_=lambda Z,k:sum(np.roll(np.roll(Z,i,0),j,1) for i in range(-k,k+1) for j in range(-k,k+1))
    K=2; m=from_(M,K)/np.maximum(from_(C,K),.6)*(from_(C,K)>0); m=np.clip(m*gain,0,1)[...,None]; skin[...,:3]=skin[...,:3]*(1-m)+np.array(col)*m
lum=skin[...,:3]@np.array([.3,.6,.1])
skin[...,:3]=np.clip(skin[...,:3]*(np.array([.93,.80,.69]) if MOM else np.array([1.0,.88,.77])),0,1)
splat(br,tex_of(brow),(.07,.045,.035),1.25 if MOM else 1.0,90000)
splat(la,tex_of(lash),(.07,.04,.035),.8,40000,.0025)
def tint(targets,col,amt,pw=1): # colour the skin where a face target moves it (lips, cheeks)
    q=sum(np.linalg.norm(target(TD+x+'.target.gz',n),axis=1) for x in targets); q=np.clip(q/np.percentile(q[q>1e-6],85),0,1)**pw; q[~head]=0; me=o.data; me.calc_loop_triangles(); U0=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',U0); U0=U0.reshape(-1,2); LV=np.array([l.vertex_index for l in me.loops]); F0=np.array([z.loops for z in me.loop_triangles]); F0=F0[q[LV[F0]].max(1)>.01]; M=np.zeros((H,Wd),np.float32)
    for f in F0:
        a,b,c=U0[f]*[Wd,H]; m=int(max(np.ptp([a[0],b[0],c[0]]),np.ptp([a[1],b[1],c[1]]))*1.6)+2; g=np.linspace(0,1,m); A_,B_=np.meshgrid(g,g); k=A_+B_<=1.0001; A_,B_=A_[k],B_[k]; xy=(1-A_-B_)[:,None]*a+A_[:,None]*b+B_[:,None]*c; w=(1-A_-B_)*q[LV[f[0]]]+A_*q[LV[f[1]]]+B_*q[LV[f[2]]]; M[np.clip(xy[:,1].astype(int),0,H-1),np.clip(xy[:,0].astype(int),0,Wd-1)]=w
    m=(M*amt)[...,None]; skin[...,:3]=skin[...,:3]*(1-m)+skin[...,:3].mean(-1,keepdims=True)*2.0*np.array(col)*m
LP=['mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr']; CK=['cheek/l-cheek-volume-incr','cheek/r-cheek-volume-incr']
tint(LP,(.95,.16,.2) if MOM else (.95,.52,.46),.75 if MOM else .4,1.5); tint(CK,(1.0,.5,.4),.12 if MOM else .13,1.8); skin[...,:3]=np.clip(skin[...,:3],0,1)
# crop the head's own patch of the texture
u0=U[F.ravel()].min(0)-.004; u1=U[F.ravel()].max(0)+.004; print('uv box',u0,u1)
x0,y0,x1,y1=[int(v) for v in (u0[0]*Wd,u0[1]*H,u1[0]*Wd,u1[1]*H)]; x0=max(x0,0);y0=max(y0,0)
def save(a,name):
    im=bpy.data.images.new(name,a.shape[1],a.shape[0],alpha=False); q=a.copy(); q[...,3]=1; im.pixels.foreach_set(q.astype(np.float32).ravel()); im.filepath_raw=OUT+name+'.png'; im.file_format='PNG'; im.save()
ht=img(A+f'hair/{HN}/{HN}_diffuse.png'); al=ht[...,3:]; lu=ht[...,:3]@np.array([.3,.6,.1]); lu=(lu/np.percentile(lu[al[...,0]>.5],90)).clip(0,1.3)[...,None]; ht[...,:3]=np.array([.022,.015,.012])+(lu**1.1*np.array([.085,.058,.045]) if MOM else lu**2*np.array([.21,.14,.10])); hi=bpy.data.images.new('hair',ht.shape[1],ht.shape[0],alpha=True); hi.pixels.foreach_set(ht.astype(np.float32).ravel()); hi.filepath_raw=OUT+who+'-hair.png'; hi.file_format='PNG'; hi.save()
save(skin[y0:y1,x0:x1],who+'-skin'); ee=img(A+'eyes/materials/brown_eye.png'); ee[...,:3]=np.clip(ee[...,:3]**.85*1.12,0,1); rd=ee[...,0]-ee[...,2]; ir=np.clip((.62-ee[...,1])*4,0,1)[...,None]; ee[...,:3]=ee[...,:3]*(1-ir)+ee[...,:3].mean(-1,keepdims=True)*np.array([1.0,.62,.38])*ir; save(ee,who+'-eye')
if MOM: save(tex_of(teeth),who+'-teeth')
# to game space: chin at 0, up = y, facing +z, crown at 1
k=1/(top-chin); org=np.array([0,(eyeL[1]+eyeR[1])/2,chin]); G=lambda p:np.stack([(p[:,0]-org[0])*k,(p[:,2]-org[2])*k,-(p[:,1]-org[1])*k],1); R=lambda q:np.stack([q[:,0],q[:,2],-q[:,1]],1)
def pack(m,box=None,shut=None):
    p,nn,l,u,f=m; p=G(p); nn=R(nn); uu=u.copy()
    if box: uu=(uu*[Wd,H]-[box[0],box[1]])/[box[2]-box[0],box[3]-box[1]]
    key={}; pos=[];nor=[];uv=[];idx=[]
    for li in f.ravel():
        a=(int(l[li]),round(float(uu[li,0]),5),round(float(uu[li,1]),5))
        if a not in key: key[a]=len(pos); pos.append(p[a[0]]);nor.append(nn[a[0]]);uv.append(uu[li])
        idx.append(key[a])
    if shut is not None: q3=G(shut); inv=[k0[0] for k0 in key]; extra=[round(float(x),5) for x in (q3[inv]-p[inv]).ravel()]
    r=lambda z:[round(float(x),5) for x in np.array(z).ravel()]
    return dict(p=r(pos),n=r(nor),u=r(uv),i=idx,**({'shut':extra} if shut is not None else {}))
out=dict(skin=pack(sk,(x0,y0,x1,y1),SB),eyes=pack(ey)); 
out['hair']=pack(hr); m=pack(hd,(x0,y0,x1,y1)); m.pop('n'); g=lambda q:G(J(q)[None])[0].tolist(); m['j']=dict(wrist=g('hand'),mid=g('finger-3-4'),index=g('finger-2-1'),pinky=g('finger-5-1')); out['hand']=m; print('hand',m['j'],len(m['i'])//3)
m=pack(ft,(x0,y0,x1,y1)); m['ankle']=G(an[None])[0].tolist(); out['foot']=m
if MOM: out['teeth']=pack(te)
# bald skull radius in every direction, ears ignored: the hair is grown on this
EV=ear; bmf=[]; me=o.data; keepf=[tuple(q.vertices) for q in me.polygons if all(head[v] and not ear[v] for v in q.vertices)]; b2=BVHTree.FromPolygons([tuple(p) for p in W],keepf)
c=np.array([0,0,0.]); cw=Vector((0,(eyeL[1]+.075/ (k*.22)*0+ (hv[:,1].min()+hv[:,1].max())/2)/1 if False else float((W[head&~ear&(W[:,2]>eyeL[2])][:,1].min()+W[head&~ear&(W[:,2]>eyeL[2])][:,1].max())/2),float(eyeL[2]+.01)))
NU,NV=96,64; RR=[]
for j in range(NV+1):
    ph=math.pi*j/NV
    for i in range(NU):
        th=2*math.pi*i/NU; dr=Vector((math.sin(ph)*math.sin(th),-math.sin(ph)*math.cos(th),math.cos(ph))); hit=None; orig=cw.copy(); dist=0
        for _ in range(6):
            co,_n,_f,ds=b2.ray_cast(orig,dr)
            if co is None: break
            dist=(co-cw).length; orig=co+dr*1e-4
        RR.append(round(dist*k,5) if dist else None)
for j in range(NV+1): # bridge the gap where each ear was
    row=RR[j*NU:(j+1)*NU]; ok=[i for i,v in enumerate(row) if v]
    if ok: RR[j*NU:(j+1)*NU]=[round(float(v),5) for v in np.interp(range(NU),ok,[row[i] for i in ok],period=NU)]
last=.5
for j in range(NV+1): RR[j*NU:(j+1)*NU]=[v if v else last for v in RR[j*NU:(j+1)*NU]]; last=min(RR[j*NU:(j+1)*NU])
out['skull']=dict(nu=NU,nv=NV,c=[0,float((cw.z-chin)*k),float(-(cw.y-org[1])*k)],r=RR)
ew=G(W[ear&(W[:,0]>0)]); out['ear']=[ew.min(0).tolist(),ew.max(0).tolist()]; out['eye']=G(eyeL[None])[0].tolist()
json.dump(out,open(OUT+who+'.json','w')); print('done',who,{a:len(b['i'])//3 for a,b in out.items() if isinstance(b,dict) and 'i' in b},out['ear'],out['eye'])
