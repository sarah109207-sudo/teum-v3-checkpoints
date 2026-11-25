import * as T from 'three';
import { block, clay, group, loft, object, oval, tube } from './model.mjs';

const canvas = clay('#e2cdb0');
const seam = clay('#9e8777');
const cream = clay('#f2e7d4');
const leather = clay('#756459');
const ink = clay('#52565b');
const sage = clay('#747f68');
const mint = clay('#9fada3');

export function addHeadwear(head, gear) {
  if (gear === 'headphones') {
    tube(head, ink, [[-.277,.010,0],[-.279,.145,0],[-.216,.277,0],[0,.340,0],[.216,.277,0],[.279,.145,0],[.277,.010,0]], .025);
    for (const side of [-1,1]) {
      oval(head,ink,[.049,.090,.073],[side*.268,-.002,.031]);
      oval(head,cream,[.045,.095,.079],[side*.303,-.002,.032]);
      oval(head,mint,[.019,.065,.057],[side*.335,-.002,.037]);
    }
  }
  if (gear === 'camera') {
    loft(head,sage,[[.165,.253,.245,.016],[.194,.282,.26,.007],[.255,.263,.251,.004],[.325,.227,.211,.003],[.373,.146,.146,0],[.387,.004,.004,0]]);
    oval(head,sage,[.239,.024,.154],[0,.175,.305]).rotation.x=-.14;
    block(head,canvas,[.091,.044,.015],[0,.266,.260],.010);
    tube(head,mint,[[0,.389,-.016],[0,.369,.116],[0,.312,.213],[0,.289,.251]],.0055);
  }
}

function collaredShirt(body, m) {
  block(body,m.cuff,[.044,.35,.021],[0,.245,.146],.007);
  for (const side of [-1,1]) block(body,m.lapel,[.079,.118,.036],[side*.053,.461,.144],.011).rotation.z=side*.48;
  for (const y of [.13,.24,.35]) oval(body,cream,[.009,.009,.006],[0,y,.162]);
}

function tiedApron(body, color) {
  const cloth = clay(color);
  const edging = clay(new T.Color(color).multiplyScalar(.76));
  const pocket = clay(new T.Color(color).multiplyScalar(1.17));
  tube(body,edging,[[-.095,.368,.166],[-.137,.488,.147],[-.098,.535,.062],[.094,.535,.062],[.134,.486,.147],[.096,.367,.166]],.014);
  block(body,cloth,[.241,.262,.058],[0,.246,.150],.023);
  block(body,cloth,[.377,.278,.067],[0,.002,.136],.029);
  tube(body,edging,[[-.168,.124,.151],[-.085,.120,.184],[.083,.120,.184],[.168,.124,.151]],.009);
  block(body,pocket,[.171,.091,.035],[.043,.017,.177],.012);
  block(body,edging,[.17,.014,.013],[.043,.058,.195],.005);
  oval(body,cloth,[.049,.024,.041],[.222,.114,-.110]).rotation.z=.57;
  oval(body,cloth,[.042,.024,.032],[.170,.120,-.110]).rotation.z=-.41;
}

function cardigan(body, m) {
  for (const side of [-1,1]) {
    tube(body,m.cuff,[[side*.118,.508,.123],[side*.104,.442,.152],[side*.048,.340,.172],[side*.035,.227,.171],[side*.039,.029,.153]],.019);
    block(body,m.cuff,[.074,.023,.019],[side*.133,.097,.136],.006);
  }
  for (const y of [.078,.154,.229]) {
    oval(body,leather,[.016,.016,.010],[.036,y,.183]);
    oval(body,canvas,[.006,.007,.003],[.036,y,.192]);
  }
  for (let i=0;i<9;i++) {
    const x=(i-4)*.034;
    tube(body,m.cuff,[[x,-.015,.129],[x,.006,.146],[x,.030,.154]],.004);
  }
}

export function addGarment(body, m, appearance) {
  if (appearance.garment === 'apron') tiedApron(body,appearance.apron);
  else if (appearance.garment === 'shirt') collaredShirt(body,m);
  else if (appearance.garment === 'cardigan') cardigan(body,m);
  else if (appearance.garment === 'sweatshirt') {
    tube(body,m.cuff,[[-.102,.505,.102],[-.083,.467,.134],[0,.454,.148],[.083,.467,.134],[.102,.505,.102]],.014);
    block(body,m.lapel,[.207,.072,.028],[0,.147,.142],.026);
  }
  if (appearance.gear === 'badge') {
    const ribbon=clay('#5b7187');
    tube(body,ribbon,[[-.113,.509,.093],[-.101,.429,.156],[-.060,.340,.179],[0,.256,.185],[.062,.340,.179],[.102,.429,.156],[.113,.509,.093]],.010);
    block(body,ink,[.100,.138,.025],[0,.187,.185],.012);
    block(body,cream,[.087,.117,.015],[0,.187,.202],.010);
    block(body,mint,[.074,.027,.012],[0,.224,.211],.005);
    for (const y of [.185,.168]) block(body,seam,[.046,.007,.009],[0,y,.210],.002);
  }
  if (appearance.gear === 'camera') {
    tube(body,leather,[[.163,.51,.099],[.107,.444,.160],[.034,.306,.178],[-.061,.193,.165],[-.190,.099,.161]],.018);
    tube(body,leather,[[.163,.51,.099],[.150,.521,-.029],[.044,.361,-.153],[-.115,.177,-.121],[-.220,.087,-.035]],.018);
    const bag = group(body,-.182,.061,.161);
    bag.rotation.z=-.10;
    block(bag,ink,[.251,.171,.131],[0,0,.033],.028);
    block(bag,leather,[.238,.074,.048],[0,.054,.096],.018);
    const lens=object(bag,new T.CylinderGeometry(.049,.049,.032,20),ink,.014,-.013,.114);
    lens.rotation.x=Math.PI/2;
    oval(bag,mint,[.036,.036,.010],[.014,-.013,.136]);
    block(bag,cream,[.037,.016,.008],[-.071,.037,.128],.005);
    return bag;
  }
  if (appearance.gear === 'backpack') {
    const pack=block(body,leather,[.286,.347,.191],[0,.244,-.173],.048);
    block(body,sage,[.225,.109,.042],[0,.156,-.277],.028);
    for (const side of [-1,1]) tube(body,sage,[[side*.165,.461,-.171],[side*.168,.516,.034],[side*.164,.420,.143],[side*.146,.240,.155],[side*.186,.091,.087]],.017);
    return pack;
  }
  return null;
}
