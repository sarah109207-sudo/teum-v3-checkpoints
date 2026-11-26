param(
  [Parameter(Mandatory)] [string] $Sillim,
  [Parameter(Mandatory)] [string] $Yeouido
)

$ErrorActionPreference = 'Stop'
$zones = @(
  @{ id='sillim'; path=$Sillim; lat=37.48430; lon=126.92900; bounds=@(126.92620,37.48255,126.93205,37.48705)
     sites=@(@('station','신림역 5번 출구','13890055018',0,0),@('villa','민지가 보러 간 집','',-25,21),@('room','소금빛 원룸','',-20,-19)) },
  @{ id='yeouido'; path=$Yeouido; lat=37.52110; lon=126.92450; bounds=@(126.92120,37.51810,126.92870,37.52300)
     sites=@(@('station','여의도역','12468853419',-10,-7),@('office','파란이음 스튜디오','',24,12)) }
)
$foot = @('pedestrian','footway','path','steps','cycleway')
$width = @{primary=4.6;secondary=3.7;tertiary=2.75;residential=1.55;living_street=1.4;unclassified=1.7;service=1.18;pedestrian=1.8;footway=.78;path=.72;steps=.68;cycleway=.85}
$heights = @{house=7;residential=9;apartments=14;office=24;commercial=22;retail=8;public=17;school=14}

function Point($lat,$lon) {
  $scale = .2
  $east = 111190 * [Math]::Cos($zone.lat*[Math]::PI/180)
  ,@([Math]::Round(($lon-$zone.lon)*$east*$scale,2),[Math]::Round(($zone.lat-$lat)*111190*$scale,2))
}

function Tags($element) {
  $tags = @{}
  foreach ($tag in $element.SelectNodes('tag')) { $tags[$tag.k]=$tag.v }
  $tags
}

$out = [ordered]@{}
foreach ($zone in $zones) {
  $osm = [xml](Get-Content -LiteralPath $zone.path -Raw -Encoding utf8)
  $nodes = @{}
  $ways = @{}
  foreach ($node in $osm.SelectNodes('/osm/node')) { $nodes[$node.id]=Point ([double]$node.lat) ([double]$node.lon) }
  foreach ($way in $osm.SelectNodes('/osm/way')) { $ways[$way.id]=$way }
  $roads = [Collections.Generic.List[object]]::new()
  $buildings = [Collections.Generic.List[object]]::new()
  $openSpaces = [Collections.Generic.List[object]]::new()
  $encoded = [Collections.Generic.HashSet[string]]::new()

  function Outline($way) {
    $items = @($way.SelectNodes('nd') | ForEach-Object { if ($nodes.ContainsKey($_.ref)) { ,$nodes[$_.ref] } })
    if ($items.Count -gt 3 -and ($items[0] -join ',') -eq ($items[-1] -join ',')) { $items = $items[0..($items.Count-2)] }
    ,$items
  }
  function Building($way,$tags) {
    if (!$encoded.Add($way.id)) { return }
    $outline=Outline $way
    if ($outline.Count -lt 3) { return }
    $kind=$tags.building
    if ($kind -eq 'yes' -and $tags.office) { $kind='office' }
    $height=if ($tags.height -match '^([\d.]+)\s*m?$') {[double]$Matches[1]}
      elseif ($tags.'building:levels' -match '^([\d.]+)$') { 3*[double]$Matches[1] }
      elseif ($heights.ContainsKey($kind)) { $heights[$kind] }
      else { if ($zone.id -eq 'sillim') { 7 } else { 13 } }
    $label=$tags.'name:ko'
    if (!$label) { $label=$tags.name }
    $buildings.Add(@($way.id,$kind,[Math]::Round([Math]::Clamp($height*.20,.55,17),2),$label,$outline))
  }
  foreach ($relation in $osm.SelectNodes('/osm/relation[tag[@k="building"]]')) {
    $tags = Tags $relation
    foreach ($member in $relation.SelectNodes('member[@type="way" and @role="outer"]')) {
      if ($ways.ContainsKey($member.ref)) { Building $ways[$member.ref] $tags }
    }
  }
  foreach ($way in $ways.Values | Sort-Object {[long]$_.id}) {
    $tags = Tags $way
    if ($tags.building -and $tags.building -ne 'no') { Building $way $tags }
    $kind = $tags.highway -replace '_link$',''
    if ($kind -and $width.ContainsKey($kind) -and $tags.tunnel -ne 'yes' -and $tags.access -ne 'private') {
      $line = @($way.SelectNodes('nd') | ForEach-Object { if ($nodes.ContainsKey($_.ref)) { ,$nodes[$_.ref] } })
      if ($line.Count -gt 1) {
        $surface=if ($tags.footway -eq 'crossing') {'crossing'} elseif ($foot -contains $kind) {'foot'} else {'road'}
        $roads.Add(@($way.id,$width[$kind],$surface,($tags.'name:ko' ?? $tags.name),$line))
      }
    }
    if ($tags.leisure -in @('park','garden','recreation_ground') -or $tags.landuse -in @('grass','meadow') -or $tags.waterway -eq 'riverbank' -or $tags.natural -in @('water','wood')) {
      $outline=Outline $way
      if ($outline.Count -ge 3) { $openSpaces.Add(@($(if($tags.natural -eq 'water' -or $tags.waterway -eq 'riverbank'){'water'}else{'green'}),$outline)) }
    }
  }
  $sites=[ordered]@{}
  foreach ($site in $zone.sites) {
    $point=if ($site[2]) { ,$nodes[$site[2]] } else { ,@(0,0) }
    if (!$point) { throw "Missing OSM site $($site[2])" }
    $sites[$site[0]]= [ordered]@{label=$site[1]; osm=$site[2]; x=[Math]::Round($point[0]+$site[3],2); z=[Math]::Round($point[1]+$site[4],2)}
  }
  $sw=Point $zone.bounds[1] $zone.bounds[0]
  $ne=Point $zone.bounds[3] $zone.bounds[2]
  $out[$zone.id]=[ordered]@{bbox=$zone.bounds; bounds=@($sw[0],$ne[1],$ne[0],$sw[1]); sites=$sites; buildings=$buildings; roads=$roads; terrain=$openSpaces}
}
$out | ConvertTo-Json -Depth 9 -Compress | Set-Content -LiteralPath (Join-Path $PSScriptRoot '../neighborhood-preview/osm-data/seoul.json') -Encoding utf8NoBOM
