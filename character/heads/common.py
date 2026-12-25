import bpy, sys, math, importlib, gzip, glob, os, json
import numpy as np
from mathutils import Vector
S=os.environ['WORK']+'/' # folder holding mh_assets/x (the MakeHuman system assets); A=S+'mh_assets/x/'; F=S+'fit/'
bpy.ops.wm.open_mainfile(filepath=S+'bl/base.blend') if '--base' in sys.argv else None
bpy.ops.preferences.addon_enable(module='bl_ext.blender_org.mpfb')
_m='bl_ext.blender_org.mpfb.services.'
HS=importlib.import_module(_m+'humanservice').HumanService; TS=importlib.import_module(_m+'targetservice').TargetService
TD=os.path.dirname(importlib.import_module('bl_ext.blender_org.mpfb').__file__)+'/data/targets/'
def human(): return next(o for o in bpy.data.objects if o.type=='MESH' and len(o.data.vertices)==19158)
def coords(o):
    kb=o.data.shape_keys.key_blocks; n=len(o.data.vertices); b=np.empty(n*3); kb[0].data.foreach_get('co',b); out=b.copy()
    for k in kb[1:]:
        if k.value: a=np.empty(n*3); k.data.foreach_get('co',a); out+=k.value*(a-b)
    return out.reshape(-1,3)
def set_delta(o,d,name='Fit'):
    kb=o.data.shape_keys.key_blocks; k=kb.get(name) or o.shape_key_add(name=name,from_mix=False); b=np.empty(len(o.data.vertices)*3); kb[0].data.foreach_get('co',b); k.data.foreach_set('co',b+d.ravel()); k.value=1; o.data.update()
def target(path,n):
    d=np.zeros((n,3))
    for l in gzip.open(path,'rt'):
        p=l.split()
        if len(p)==4 and p[0][0]!='#': d[int(p[0])]=(float(p[1])*.1,-float(p[3])*.1,float(p[2])*.1)
    return d
