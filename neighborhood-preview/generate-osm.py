"""Build the chapter's ODbL scene data from an OpenStreetMap XML extract."""

import argparse
from collections import defaultdict, deque
import json
from math import cos, hypot, radians
from pathlib import Path
import re
from xml.etree import ElementTree as ET

ORIGIN = (36.606, 127.292)
SCALE = 0.2
LAT = 111190 * SCALE
LON = 111190 * cos(radians(ORIGIN[0])) * SCALE
BOUNDS = (-249, -496, 190, 184)
ROAD = {'primary': 3.8, 'secondary': 3.35, 'tertiary': 2.85, 'residential': 1.7,
        'living_street': 1.45, 'unclassified': 1.65, 'service': 1.25, 'track': .7}
FOOT = {'pedestrian': 1.5, 'footway': .9, 'path': .65, 'steps': .85, 'cycleway': 1.05, 'bridleway': .65}
DEFAULT_HEIGHT = {'university': 12, 'school': 9, 'train_station': 8, 'house': 5.8,
                  'commercial': 8, 'retail': 6, 'residential': 8, 'apartments': 15,
                  'dormitory': 13, 'parking': 5.5, 'industrial': 7, 'shed': 3, 'garage': 3}
BUILDINGS_OF_INTEREST = {
    'home': ('1075575118', '모과빛 원룸'),
    'office': ('475087350', None),
    'faculty': ('235622752', None),
    'hall': ('434856622', None),
    'cafe': ('1075575119', '잔물결 카페'),
    'mart': ('1075575111', '모퉁이 마트'),
}
ANCHOR_NODES = {'stop': '4656657989', 'station': '11840754033', 'stationBack': '11840754029'}
RAIL_WAYS = {'475819977': '조치원지하차도', '1035030796': '조치원지하차도', '783648119': '조치원지하차도',
             '182813808': '조치원지하차도', '326332450': '조치원교', '802414270': '조치원교',
             '802414281': '조치원교', '1381349297': '철도 보행육교', '1275211370': '조치원역 연결통로'}

def tags(element):
    return {tag.get('k'): tag.get('v') for tag in element.findall('tag')}

def project(lat, lon):
    return round((lon - ORIGIN[1]) * LON, 2), round((ORIGIN[0] - lat) * LAT, 2)

def inside(point, margin=0):
    x, z = point
    left, back, right, front = BOUNDS
    return left-margin <= x <= right+margin and back-margin <= z <= front+margin

def center(points):
    return [round(sum(axis)/len(axis), 2) for axis in zip(*points)]

def distance(a, b):
    return hypot(b[0]-a[0], b[1]-a[1])

def crosses(a,b,c,d):
    if max(a[0],b[0])<min(c[0],d[0]) or max(c[0],d[0])<min(a[0],b[0]) or max(a[1],b[1])<min(c[1],d[1]) or max(c[1],d[1])<min(a[1],b[1]):
        return False
    def side(p,q,r):
        return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
    return side(a,b,c)*side(a,b,d)<0 and side(c,d,a)*side(c,d,b)<0

def height(attrs):
    raw = attrs.get('height', '').strip()
    match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*m?', raw)
    if match and float(match.group(1)) > 0:
        return [float(match.group(1)), 'height']
    raw = attrs.get('building:levels', '').strip()
    if re.fullmatch(r'\d+(?:\.\d+)?', raw) and float(raw)>0:
        return [round(float(raw)*3.1,2), 'levels']
    return [DEFAULT_HEIGHT.get(attrs.get('building'), 6.5), 'default']

def width_and_type(attrs):
    kind = attrs.get('highway', '').removesuffix('_link')
    if kind in ROAD:
        return ROAD[kind], kind
    if kind in FOOT:
        return FOOT[kind], kind
    return 0, ''

def street_tags(kind, attrs):
    """Retain surface and access metadata used by the game scene."""
    foot = attrs.get('foot')
    bicycle = attrs.get('bicycle')
    cross = attrs.get('footway') == 'crossing' or attrs.get('cycleway') == 'crossing'
    if cross:
        surface = 'crossing'
    elif kind == 'cycleway':
        surface = 'cycle'
    elif kind == 'footway' and attrs.get('footway') == 'sidewalk':
        surface = 'sidewalk'
    else:
        surface = 'road' if kind in ROAD else 'footpath'
    walk = surface != 'road' and foot not in ('no','private') and (surface != 'cycle' or foot in ('yes','designated','permissive'))
    ride = (surface == 'road' or kind == 'cycleway' or bicycle == 'designated' and cross) and bicycle not in ('no','private','dismount')
    data = {'surface':surface,'walk':walk,'ride':ride}
    if surface == 'cycle' and attrs.get('segregated') == 'yes':
        data['segregated'] = True
    if cross:
        markings = attrs.get('crossing:markings')
        data['marked'] = markings != 'no' and (markings is not None or attrs.get('crossing') in ('marked','zebra'))
        data['walk'] = foot not in ('no','private')
    if surface == 'road':
        if attrs.get('highway','').endswith('_link'):
            data['link'] = True
        sidewalk = attrs.get('sidewalk')
        cycle = attrs.get('cycleway')
        sides = ((-1,'left'),(1,'right'))
        data['sidewalks'] = [i for i,side in sides
                             if attrs.get('sidewalk:'+side,attrs.get('sidewalk:both','yes' if sidewalk in (side,'both') else '')) == 'yes']
        data['cycles'] = [i for i,side in sides
                          if attrs.get('cycleway:'+side,attrs.get('cycleway:both',cycle)) in ('lane','track')]
        data['oneway'] = -1 if attrs.get('oneway') == '-1' else int(attrs.get('oneway') in ('yes','1','true'))
    if attrs.get('access') in ('no','private'):
        data['walk'] = data['walk'] and foot in ('yes','designated','permissive')
        data['ride'] = data['ride'] and bicycle in ('yes','designated','permissive')
    return data

def parse(path):
    root = ET.parse(path).getroot()
    nodes = {n.get('id'): (project(float(n.get('lat')),float(n.get('lon'))),tags(n))
             for n in root.findall('node')}
    ways = {w.get('id'): ([n.get('ref') for n in w.findall('nd')],tags(w))
            for w in root.findall('way')}
    return root, nodes, ways

def outer_rings(relation, ways):
    fragments = [ways[m.get('ref')][0][:] for m in relation.findall('member')
                 if m.get('type')=='way' and m.get('role')=='outer' and m.get('ref') in ways]
    rings = []
    while fragments:
        ring = fragments.pop()
        while ring and ring[0] != ring[-1]:
            match = next((i for i, refs in enumerate(fragments) if ring[-1] in (refs[0],refs[-1])), None)
            if match is None:
                break
            refs = fragments.pop(match)
            if ring[-1]==refs[-1]:
                refs.reverse()
            ring.extend(refs[1:])
        if len(ring)>3 and ring[0]==ring[-1]:
            rings.append(ring)
    return rings

def ground_kind(attrs):
    landuse, natural, leisure, material = (attrs.get(k) for k in ('landuse','natural','leisure','surface'))
    if landuse == 'flowerbed' or natural == 'flowerbed' or leisure == 'flowerbed':
        return 'flowerbed'
    if attrs.get('amenity') == 'parking' and attrs.get('parking') not in ('underground','multi-storey'):
        return 'parking'
    if leisure in ('pitch','track'):
        return 'grass' if material == 'grass' else 'field'
    if landuse in ('grass','meadow','recreation_ground') or natural == 'grassland' or leisure == 'garden':
        return 'grass'
    if material in ('dirt','earth','ground','gravel','sand','fine_gravel','compacted'):
        return 'dirt'
    return None

def emit(source, output):
    root, nodes, ways = parse(source)
    def points(refs):
        return [nodes[ref][0] for ref in refs if ref in nodes]
    def display_name(attrs):
        return attrs.get('name:ko') or attrs.get('name') or ''
    def visible_refs(refs):
        return all(ref in nodes for ref in refs) and any(inside(nodes[ref][0],12) for ref in refs)
    buildings, roads, rails, waters, crossing, islands, crosswalks, terrain = [], [], [], [], [], [], [], []
    by_id = {}
    graph = defaultdict(list)
    rail_segments=[(a,b) for refs,t in ways.values() if t.get('railway')=='rail' and visible_refs(refs)
                   for a,b in zip(points(refs),points(refs)[1:])]
    def grade_is_clear(a,b,grade):
        if grade or any(nodes[ref][1].get('railway') in ('level_crossing','crossing') for ref in (a,b)):
            return True
        return not any(crosses(nodes[a][0],nodes[b][0],p,q) for p,q in rail_segments)
    for i,(refs,t) in ways.items():
        if not refs or not visible_refs(refs):
            continue
        ring = refs[0]==refs[-1] and len(refs)>3
        if ring and t.get('building') not in (None,'no'):
            shape=points(refs[:-1])
            if len(set(shape))>=3:
                kind=t.get('building')
                if t.get('office')=='government' or t.get('amenity') in ('townhall','police','fire_station','post_office'):
                    kind='public'
                elif t.get('shop') or t.get('amenity') in ('restaurant','cafe','fast_food'):
                    kind='commercial'
                building=[i,*height(t),shape,kind]
                buildings.append(building)
                by_id[i]=building
        if t.get('railway')=='rail':
            rails.append(points(refs))
        if t.get('waterway') in ('river','stream','canal'):
            waters.append(points(refs))
        if ring and t.get('natural')=='water':
            islands.append(points(refs[:-1]))
        ground = ground_kind(t)
        if ring and ground:
            terrain.append([ground,points(refs[:-1])])
        width, kind = width_and_type(t)
        if not width:
            continue
        way_points=points(refs)
        grade=-1 if t.get('tunnel') in ('yes','building_passage') else 1 if t.get('bridge') not in (None,'no') or i=='1275211370' else 0
        travel=street_tags(kind,t)
        visible=[refs[0]]
        for a,b in zip(refs,refs[1:]):
            if grade_is_clear(a,b,grade):
                visible.append(b)
            else:
                if len(visible)>1:
                    roads.append([kind,width,grade,points(visible),travel])
                visible=[b]
        if len(visible)>1:
            roads.append([kind,width,grade,points(visible),travel])
        if i in RAIL_WAYS:
            crossing.append([i,RAIL_WAYS[i],grade,kind,way_points])
        if travel['surface']=='crossing' and travel['walk'] and travel['marked'] and grade==0 and distance(way_points[0],way_points[-1])>.34:
            crosswalks.append(way_points)
        if t.get('foot') in ('no','private') or (t.get('access') in ('no','private') and t.get('foot') not in ('yes','designated','permissive')):
            continue
        for a,b in zip(refs,refs[1:]):
            if nodes[a][0]==nodes[b][0] or not (inside(nodes[a][0]) and inside(nodes[b][0])) or not grade_is_clear(a,b,grade):
                continue
            graph[a].append((b,width,grade))
            graph[b].append((a,width,grade))
    for relation in root.findall('relation'):
        t=tags(relation)
        if t.get('type')!='multipolygon':
            continue
        ground = ground_kind(t)
        building = t.get('building') not in (None,'no')
        water = t.get('natural') == 'water'
        if ground or building or water:
            for index,refs in enumerate(outer_rings(relation,ways)):
                if not visible_refs(refs):
                    continue
                if water:
                    islands.append(points(refs[:-1]))
                if ground:
                    terrain.append([ground,points(refs[:-1])])
                if building:
                    buildings.append([relation.get('id')+'r'+str(index),*height(t),points(refs[:-1]),t.get('building')])

    # Retain disconnected pedestrian segments for rendering. Routing uses the
    # connected component which contains the signed railway-station entrance.
    seed=ANCHOR_NODES['station']
    if seed not in graph:
        seed=min(graph,key=lambda ref:distance(nodes[ref][0],nodes[ANCHOR_NODES['station']][0]))
    connected = {seed}
    queue = deque([seed])
    while queue:
        for b,_,_ in graph[queue.popleft()]:
            if b not in connected:
                connected.add(b)
                queue.append(b)
    ordered = sorted(connected,key=int)
    pos = [nodes[ref][0] for ref in ordered]
    index = {ref:idx for idx,ref in enumerate(ordered)}
    edges = [[index[a],index[b],width,grade] for a in ordered for b,width,grade in graph[a] if index[a]<index[b]]

    campus_id='227115256'
    hongik_id='795312568'
    landmarks = {
        key:{'id':way,'title':alias or display_name(ways[way][1]),'outline':by_id[way][3]}
        for key,(way,alias) in BUILDINGS_OF_INTEREST.items()
    }
    for key,n in ANCHOR_NODES.items():
        raw=nodes[n][1]
        landmarks[key]={'id':n,'title':display_name(raw),'point':nodes[n][0]}
    landmarks['stop']['title'] += ' 정류장'
    landmarks['campus']={'id':campus_id,'title':display_name(ways[campus_id][1]),'outline':points(ways[campus_id][0][:-1])}
    if hongik_id in ways:
        landmarks['hongikCampus']={'id':hongik_id,'title':display_name(ways[hongik_id][1]),'outline':points(ways[hongik_id][0][:-1])}

    for key,name,lon,lat in [('hongikHome','솔틈 원룸',127.29104,36.61903),('familyHome','다온집',127.2961,36.60082)]:
        target=project(lat,lon)
        nearest=min((b for b in buildings if b[-1] in ('house','residential','apartments','yes','detached')),
                    key=lambda b:distance(target,center(b[3])))
        landmarks[key]={'id':nearest[0],'title':name,'outline':nearest[3]}
    official = {obj['id'] for obj in landmarks.values()}
    labels = [[display_name(t),center(points(refs[:-1]))] for i,(refs,t) in ways.items()
              if i in by_id and i not in official and display_name(t) and
              (t.get('building')=='university' or t.get('office')=='government')]
    bus_stops = [[display_name(t),p] for p,t in nodes.values()
                 if inside(p) and t.get('highway')=='bus_stop' and display_name(t)]
    data={'origin':ORIGIN,'scale':SCALE,'metersPerDegree':[LAT,LON],'bounds':BOUNDS,'landmarks':landmarks,
          'buildings':buildings,'roads':roads,'rails':rails,'waters':waters,'waterAreas':islands,'crossings':crossing,
          'nodes':pos,'edges':edges,'officialLabels':labels,'busStops':bus_stops,'crosswalks':crosswalks,'terrain':terrain}
    campus_names = json.loads((Path(__file__).parent/'teum-campus-names.json').read_text(encoding='utf8'))
    named_buildings = {display_name(t):i for i,(_,t) in ways.items()
                       if i in by_id and display_name(t) and center(by_id[i][3])[1]>-270}
    data['campusNames'] = [[item['name'], named_buildings.get(item['name'])] for item in campus_names['buildings']]
    hongik_names = {display_name(t):i for i,(_,t) in ways.items()
                    if i in by_id and display_name(t) and center(by_id[i][3])[1]<-270}
    data['hongikNames'] = [[item['code'],item['name'],hongik_names.get(item['name']) or hongik_names.get(item['code']+'동')]
                           for item in campus_names['hongik']['buildings']]
    if '새로암기숙사' in hongik_names:
        way=hongik_names['새로암기숙사']
        landmarks['hongikDorm']={'id':way,'title':'새로암기숙사','outline':by_id[way][3]}
    civic_tags = ('townhall','post_office','police','fire_station','hospital','community_centre','library')
    data['publicNames'] = [[i,display_name(t)] for i,(_,t) in ways.items() if i in by_id and display_name(t)
                           and (t.get('office')=='government' or t.get('amenity') in civic_tags)]
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    def rental(attrs):
        return attrs.get('amenity')=='bicycle_rental' or any('어울링' in attrs.get(key,'')
                                                            for key in ('operator','network'))
    stops = [[i,t.get('name') or display_name(t),p] for i,(p,t) in nodes.items()
             if inside(p) and t.get('highway')=='bus_stop']
    bikes = [[i,t.get('name') or display_name(t),p] for i,(p,t) in nodes.items() if inside(p) and rental(t)]
    for i,(refs,t) in ways.items():
        if rental(t):
            point=center(points(refs[:-1] if refs[0]==refs[-1] else refs))
            if inside(point):
                bikes.append([i,t.get('name') or display_name(t),point])
    output.with_name('transport.json').write_text(
        json.dumps({'stops':stops,'bikes':bikes},ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    print(f'{len(buildings)} buildings, {len(roads)} road ways, {len(pos)} connected navigation nodes, {len(edges)} edges, {len(crossing)} crossing ways')
    signals = [p for p,t in nodes.values() if inside(p) and
               (t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals'
                or t.get('crossing:signals') == 'yes')]
    output.with_name('signals.json').write_text(json.dumps(signals,separators=(',',':'))+'\n',encoding='utf8')
    output.with_name('crossing-nodes.json').write_text(
        json.dumps(painted_crossing_nodes(nodes, ways),separators=(',',':'))+'\n',encoding='utf8')
    output.with_name('rail-crossing-approaches.json').write_text(
        json.dumps(rail_crossing_approaches(nodes, ways),separators=(',',':'))+'\n',encoding='utf8')


def rail_crossing_approaches(nodes, ways):
    """Keep short approaches only where an OSM road and rail share a crossing point."""
    rail_refs = {ref for refs, attrs in ways.values() if attrs.get('railway') == 'rail' for ref in refs}
    crossings = {ref for ref in rail_refs if ref in nodes and inside(nodes[ref][0]) and
                 nodes[ref][1].get('railway') in ('level_crossing', 'crossing')}
    result = []
    for refs, attrs in ways.values():
        width, _ = width_and_type(attrs)
        if not width or attrs.get('foot') in ('no', 'private') or attrs.get('access') in ('no', 'private'):
            continue
        for i, ref in enumerate(refs):
            if ref not in crossings:
                continue
            p = nodes[ref][0]
            approach = []
            for j in (i-1, i+1):
                if 0 <= j < len(refs) and refs[j] in nodes:
                    other = nodes[refs[j]][0]
                    span = distance(p, other)
                    if span > .015:
                        approach.append([round(p[k] + (other[k]-p[k])*min(1, 1.05/span), 4) for k in range(2)])
            if approach:
                result.append([ref, round(width+.65, 2), [approach[0], p, approach[1]] if len(approach)==2 else [p, approach[0]]])
    return result


def painted_crossing_nodes(nodes, ways):
    """Associate marked OSM points with the motor-way segments that touch them."""
    markers = {}
    for ref, (p, attrs) in nodes.items():
        marking = attrs.get('crossing:markings')
        crossing = (attrs.get('crossing') or '').split(';')
        if attrs.get('highway') == 'crossing' and inside(p) and marking != 'no' and (
                marking not in (None, '') or any(key in crossing for key in ('marked', 'zebra'))):
            markers[ref] = p

    motor, foot = defaultdict(list), defaultdict(list)
    for refs, attrs in ways.values():
        width, kind = width_and_type(attrs)
        if not width or not any(ref in markers for ref in refs):
            continue
        travel = street_tags(kind, attrs)
        road = travel['surface']=='road'
        if not road and not (travel['surface']=='crossing' and travel['walk']):
            continue
        grade = -1 if attrs.get('tunnel') in ('yes', 'building_passage') else 1 if attrs.get('bridge') not in (None, 'no') else 0
        for i, ref in enumerate(refs):
            if ref not in markers:
                continue
            p = markers[ref]
            adjacent = [nodes[refs[j]][0] for j in (i-1, i+1)
                        if 0 <= j < len(refs) and refs[j] in nodes and distance(p, nodes[refs[j]][0]) > .015]
            if not adjacent:
                continue
            a, b = (adjacent[0], adjacent[-1]) if len(adjacent)>1 else (p, adjacent[0])
            span = distance(a, b)
            if span < .015:
                continue
            tangent = [(b[k]-a[k])/span for k in range(2)]
            (motor if road else foot)[ref].append((grade, width, tangent, adjacent))

    result = []
    for ref, p in markers.items():
        options = motor[ref]
        if not options:
            continue
        def rank(candidate):
            grade, width, tangent, adjacent = candidate
            guides = [axis for level, _, axis, _ in foot[ref] if grade==level]
            alignment = [abs(sum(u*v for u,v in zip(tangent,axis))) for axis in guides]
            return (min(alignment, default=.60), abs(grade), -len(adjacent), -width)
        grade, width, tangent, _ = min(options, key=rank)
        segments = {(tuple(end), w) for level, w, axis, adjacent in options
                    if level==grade and abs(sum(u*v for u,v in zip(axis,tangent))) >= .90 for end in adjacent}
        result.append([ref, p, grade, width, [round(value, 6) for value in tangent],
                       [[end, w] for end, w in sorted(segments)]])
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('--output',type=Path,default=Path(__file__).parent/'osm-data'/'jochiwon.json')
    args=parser.parse_args()
    emit(args.source,args.output)
