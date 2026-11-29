import spec from './teum-ending-titles.json' with {type:'json'};

const operators={
  '=':(value,expected)=>String(value)===expected,
  '!=':(value,expected)=>String(value)!==expected,
  '>=':(value,expected)=>typeof value==='number'&&value>=Number(expected),
};
const matches=(inputs,term)=>{
  const [,key,operator,expected]=/^([\w.가-힣]+)(!=|>=|=)?(.*)$/.exec(term)??[];
  if(!key)return false;
  if(!operator)return inputs[key]===true;
  return Object.hasOwn(inputs,key)&&inputs[key]!=null&&operators[operator](inputs[key],expected);
};
const qualifies=(inputs,expression)=>expression.split(' 또는 ').some(alternative=>
  alternative.split(' 그리고 ').every(term=>matches(inputs,term)));

export function selectEndingTitle(inputs) {
  return spec.titles.find(item=>qualifies(inputs,item.when))??spec.path_fallback[inputs.path];
}
export function endingShareLine(nickname,grade,path) {
  const fields={title:nickname,grade_total:grade,path_label:spec.path_label[path]};
  return spec.share_text.replace(/\{(\w+)\}/g,(_,key)=>fields[key]);
}