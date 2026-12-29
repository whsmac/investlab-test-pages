// The documented default endpoint returns a single current observation.
// Keep the exact accessed URL rather than inventing ?limit=1.
export const FNG_DEFAULT='https://api.alternative.me/fng/';
export function fngSourceLimit(url){
 if(url===FNG_DEFAULT)return 1;
 if(typeof url!=='string')return null;
 const m=/^https:\/\/api\.alternative\.me\/fng\/\?limit=([1-9]|[1-9]\d{1,2}|10\d{2}|1100)$/.exec(url);
 return m?Number(m[1]):null;
}
export const fngSource=url=>fngSourceLimit(url)!==null;
