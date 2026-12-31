"""The cast: who these people are."""
import numpy as np
from body import *
E_='expression/units/caucasian/'
GRIEF={E_+'eyebrows-*-inner-up':.75,E_+'mouth-depression':.45,E_+'eye-*-closure':.22}
WEARY={E_+'eyebrows-*-inner-up':.35,E_+'eye-*-closure':.2,E_+'mouth-depression':.2}
GAUNT={'cheek/*-cheek-volume-decr':.8,'cheek/*-cheek-bones-incr':.6,'cheek/*-cheek-inner-decr':.5,'head/head-fat-decr':1.}
SK=SY+'skins/'
CAST={
 # Dante: the long face, hooked nose and set jaw of the old portraits.
 'dante':dict(shape=dict(sex=1,age=.36,muscle=.45,weight=.38,height=.5,extra={'nose/nose-hump-incr':.75,'nose/nose-curve-convex':.6,'nose/nose-point-down':.5,'nose/nose-scale-depth-incr':.35,'chin/chin-prominent-incr':.45,'chin/chin-jaw-drop-incr':.2,'head/head-scale-vert-incr':.3,'cheek/*-cheek-volume-decr':.6,'cheek/*-cheek-bones-incr':.4,E_+'eyebrows-*-down':.35,E_+'mouth-compression':.25}),skin=SK+'middleage_caucasian_male/middleage_lightskinned_male_diffuse.png',eye='brown',hair=None,brow='eyebrow004',curl=.32),
 'virgil':dict(shape=dict(sex=1,age=.72,muscle=.45,weight=.42,height=.62,extra={'nose/nose-greek-incr':.5,'chin/chin-width-incr':.3,'cheek/*-cheek-volume-decr':.35,E_+'eyebrows-*-inner-up':.15}),skin=SK+'old_caucasian_male/old_lightskinned_male_diffuse.png',eye='grey',hair='short02',hc=(.36,.35,.335),brow='eyebrow009',curl=.35),
 'm1':dict(shape=dict(sex=1,age=.3,muscle=.42,weight=.06,height=.5,extra={**GAUNT,**GRIEF}),skin=SK+'middleage_caucasian_male/middleage_lightskinned_male_diffuse.png',eye='bluegreen',hair='short04',hc=(.16,.12,.09),brow='eyebrow004',curl=.5),
 'm2':dict(shape=dict(sex=1,age=.85,muscle=.35,weight=.08,height=.42,extra={**GAUNT,**WEARY,'nose/nose-scale-vert-incr':.4}),skin=SK+'old_caucasian_male/old_lightskinned_male_diffuse.png',eye='grey',hair=None,brow='eyebrow009',curl=.55),
 'm3':dict(shape=dict(sex=1,age=.4,muscle=.6,weight=.2,height=.6,eth={'african':1.},extra={**GRIEF}),skin=SK+'middleage_african_male/middleage_darkskinned_male_diffuse.png',eye='brown',hair='short01',hc=(.05,.045,.04),brow='eyebrow010',curl=.45),
 'f1':dict(shape=dict(sex=0,age=.28,muscle=.42,weight=.14,height=.5,extra={**GRIEF}),skin=SK+'young_caucasian_female/young_lightskinned_female_diffuse.png',eye='green',hair='long01',hc=(.17,.11,.065),brow='eyebrow001',curl=.4),
 'f2':dict(shape=dict(sex=0,age=.8,muscle=.4,weight=.2,height=.42,extra={**WEARY,**GAUNT}),skin=SK+'old_caucasian_female/old_lightskinned_female_diffuse.png',eye='lightblue',hair='long01',hc=(.3,.29,.275),brow='eyebrow006',curl=.5),
 'demon':dict(shape=dict(sex=1,age=.62,muscle=.95,weight=.1,height=.6,extra={**GAUNT,E_+'eyebrows-*-down':1.,E_+'nose-*-elevation':1.,E_+'mouth-retraction':.5,E_+'mouth-parling':.5,'nose/nose-hump-incr':1.,'nose/nose-point-down':.8,'chin/chin-prominent-incr':1.,'chin/chin-triangle':.8,'head/head-invertedtriangular':.6}),skin=SK+'old_african_male/x',eye='brownlight',hair=None,brow='eyebrow009',curl=.75),
 'archer':dict(shape=dict(sex=1,age=.4,muscle=.85,weight=.4,height=.55,extra={E_+'eyebrows-*-down':.4}),skin=SK+'middleage_caucasian_male/x',eye='brown',hair='long01',hc=(.07,.045,.03),brow='eyebrow009',curl=.6),
 'poet':dict(shape=dict(sex=1,age=.8,muscle=.42,weight=.4,height=.55,extra={**WEARY,'nose/nose-hump-incr':.4,'forehead/forehead-scale-vert-incr':.3}),skin=SK+'old_caucasian_male/x',eye='lightblue',hair='short02',hc=(.42,.41,.395),brow='eyebrow009',curl=.35),
 'sage':dict(shape=dict(sex=1,age=.6,muscle=.5,weight=.42,height=.6,eth={'african':1.},extra={}),skin=SK+'old_african_male/x',eye='brown',hair='short01',hc=(.35,.34,.33),brow='eyebrow010',curl=.35),
 'lady':dict(shape=dict(sex=0,age=.12,muscle=.45,weight=.4,height=.55,extra={E_+'eyebrows-*-inner-up':.35}),skin=SK+'young_caucasian_female/x',eye='blue',hair='long01',hc=(.36,.22,.1),brow='eyebrow001',curl=.35),
 'charon':dict(shape=dict(sex=1,age=1.,muscle=.75,weight=.25,height=.8,extra={**GAUNT,E_+'eyebrows-*-down':.9,'nose/nose-hump-incr':.8,'nose/nose-scale-vert-incr':.5}),skin=SK+'old_caucasian_male/x',eye='ice',hair='long01',hc=(.45,.44,.42),brow='eyebrow009',curl=.6),
 'big':dict(shape=dict(sex=1,age=.45,muscle=1.,weight=.62,height=.8,extra={E_+'eyebrows-*-down':1.,E_+'nose-*-elevation':.8,'nose/nose-volume-incr':.6,'chin/chin-width-incr':.6}),skin=SK+'middleage_caucasian_male/middleage_lightskinned_male_diffuse.png',eye='brownlight',hair=None,brow='eyebrow009',curl=.7),
}
def person(n):
    c=CAST[n];v=shape(**c['shape']);v=curl(v,c['curl']);j,e=joints(v);return c,v,j,e
def skin_pts(v,j,Q,X):
    """Pose the whole figure by its 23 bones."""
    return np.einsum('vb,bij,vj->vi',W23,Q,v)+np.einsum('vb,bi->vi',W23,X-np.einsum('bij,bj->bi',Q,j))
