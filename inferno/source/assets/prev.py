import bpy,numpy as np,math
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=True;s.view_settings.view_transform='AgX';w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.4,.5,1);w.node_tree.nodes['Background'].inputs[1].default_value=.5
    l=bpy.data.lights.new('k','SUN');l.energy=3.2;l.angle=.05;o=bpy.data.objects.new('k',l);o.rotation_euler=(.9,.2,.5);s.collection.objects.link(o)
def tob(p):p=np.asarray(p);return np.stack([p[:,0],-p[:,2],p[:,1]],1)
IM={}
def mat(tex,alpha=False,tint=(1,1,1),rough=.55,sss=0.):
    m=bpy.data.materials.new('m');m.use_nodes=True;n=m.node_tree;b=n.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough
    if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Scale'].default_value=.02
    if tex:
        t=n.nodes.new('ShaderNodeTexImage');t.image=IM.setdefault(tex,bpy.data.images.load(tex,check_existing=True));x=n.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[7].default_value=(*tint,1);n.links.new(t.outputs[0],x.inputs[6]);n.links.new(x.outputs[2],b.inputs[0])
        if alpha:n.links.new(t.outputs[1],b.inputs['Alpha'])
    else:b.inputs[0].default_value=(*tint,1)
    return m
def mesh(p,t,uv=None,tuv=None,m=None,at=(0,0,0),smooth=True):
    d=bpy.data.meshes.new('x');d.from_pydata(tob(np.asarray(p)+np.asarray(at)).tolist(),[],np.asarray(t).tolist())
    if uv is not None:
        l=d.uv_layers.new();l.data.foreach_set('uv',np.asarray(uv)[np.asarray(tuv).ravel()].astype('f').ravel())
    if smooth:d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    o=bpy.data.objects.new('x',d);bpy.context.scene.collection.objects.link(o)
    if m:d.materials.append(m)
    return o
def shot(f,eye,to,W=960,H=540,fov=40):
    s=bpy.context.scene;c=bpy.data.cameras.new('c');c.angle=math.radians(fov);o=bpy.data.objects.new('c',c);s.collection.objects.link(o);import mathutils as mu
    e=mu.Vector(tob([eye])[0]);d=mu.Vector(tob([to])[0])-e;o.location=e;o.rotation_euler=d.to_track_quat('-Z','Y').to_euler();s.camera=o;s.render.resolution_x=W;s.render.resolution_y=H;s.render.image_settings.file_format='JPEG';s.render.filepath=f;bpy.ops.render.render(write_still=True)
