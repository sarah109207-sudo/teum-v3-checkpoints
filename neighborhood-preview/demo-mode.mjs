export function isDemoMode(search) {
  return new URLSearchParams(search).get('demo')==='1';
}

export function demoStorage() {
  const items=new Map();
  return {
    getItem:key=>items.get(String(key))??null,
    setItem:(key,value)=>items.set(String(key),String(value)),
    removeItem:key=>items.delete(String(key)),
  };
}

export const demoBadge='<span class="demo-badge">시연</span>';
