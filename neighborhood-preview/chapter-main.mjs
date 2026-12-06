import * as T from 'three';
import { createPlayerVisual } from './player-model.mjs';
import { portraitSlot,portraitStage } from './dialogue-portrait.mjs';
import { chapterInterior, contact } from './scenes.mjs';
import { osmStreetScene } from './osm-scene.mjs';
import { followRoute, initializeWalker, moveWalkers, routeMeasure } from './street-motion.mjs';
import { crossingGates, crossings, crossingsAt, occupiedCrossings, yieldDistance } from './crossings.mjs';
import { canGuideScooter, crossingWait, doorApproach, manualCrossing, offGuidedRoute } from './guidance-controls.mjs';
import { pedestrianRun, rightLane, scooterLaunch, scooterRoute, scooterSurface, sidewalkPoint, slowsScooter, streetAt, surfaceUnder, walkingRoute } from './street-access.mjs';
import { cameraInsideBuilding, nearestOpen, terrainStep } from './terrain.mjs';
import { groundFeedback } from './ground-feedback.mjs';
import { onSegment, osm } from './osm-navigation.mjs';
import { drawBase } from './osm-map.mjs';
import { bicycle, createMobilityProps, scooter } from './mobility-scene.mjs';
import { acceptHelmetTask, acknowledgePatrol, alightBus, boardBus, busRoute, busStops, checkRoadRisk, collectHelmet, encounterPatrol,
  hireScooter, leaveHospital, nearestRentalSite, parkRental, rentalLabels, rentalRadius, resumeRental, returnRental, roadAccident,
  scooterContact, scooterRacks, scooterTravelMultiplier, setLicense, settleIncident } from './mobility.mjs';
import { advancePatrols, createPatrols, patrolSnapshot } from './patrol.mjs';
import { patrolModels } from './patrol-scene.mjs';
import { byPlace, campusBuildings, districtOf, gamePoint, groundHeight, housingPlace, insidePlaces, places, points, professorPlace, studentHall, walkSpeed } from './town.mjs';
import { futurePhoneName, futureStory, questStoryId, recordScholarship, story, storyUpdate, today } from './story-state.mjs';
import { chapterTwoObjective, chooseDiaryCommute } from './chapter-two.mjs';
import { advanceSecondV2,completeSecondV2,isSecondV2,secondPreview,secondView,secondViewRound,startSecondV2 } from './chapter-two-v2.mjs';
import { secondDeck,secondRules,secondStory,storeName } from './chapter-two-script.mjs';
import { aidStory,isAidChapter } from './aid-data.mjs';
import { advanceWallChapter,isWallChapter,sanitizeWallNote,startWallChapter,wallEnding,wallReady,wallStory } from './wall-state.mjs';
import { wallScreen } from './wall-ui.mjs';
import { storyScreenEpisode } from './story-screen.mjs';
import { housingCounter,housingTask } from './housing-beats.mjs';
import { healthAlleyTarget,housingAlleyTarget } from './small-alley.mjs';
import { smallAlleyController } from './small-alley-view.mjs';
import { osmAlleys } from './osm-alley.mjs';
import { aidDeck,aidRoundAt } from './aid-rebuttal.mjs';
import { advanceAidChapter,startAidChapter } from './aid-state.mjs';
import { aidScreen } from './aid-ui.mjs';
import { createChapterTwoFlow } from './chapter-two-flow.mjs';
import { advanceThirdV2,cleanHandoffUrl,finalShareText,isThirdV2,startThirdV2,thirdView,thirdViewRound } from './chapter-three-v2.mjs';
import { flashMs,glassMs,messageArrivals } from './settlement-effects.mjs';
import { bindPhoneUnlockGesture,phoneBanners,phoneNotice as phoneNoticeMarkup,sendPhoneReply } from './phone-presentation.mjs';
import { futurePhoneProfile } from './future-phone-profile.mjs';
import { bindFuturePhoneDismiss,futurePhoneStatus,phoneMode,phoneOrigin,refreshFuturePhoneClock,storyPhoneMode } from './future-phone-shell.mjs';
import { housingAcknowledgePractice,housingLessonDone,housingPhoneLesson,housingTutorialFocus,nextHousingLesson } from './housing-phone-lesson.mjs';
import { clueNotebook,clueNotebookTabs,recordNotebook } from './clue-notebook.mjs';
import { healthEpisodeSection,healthGuidePreference,healthObjects,healthRoom,healthStory,objectsInHealthRoom } from './health-data.mjs';
import { advanceHealthEpisode,startHealthEpisode } from './health-state.mjs';
import { healthNotebookItems,healthScreen } from './health-ui.mjs';
import { advanceHousingRent,housingRentChapter,housingRentStory,startHousingRent } from './housing-rent-state.mjs';
import { housingRentSecondScreen,rentNotebookItems } from './housing-rent-ui.mjs';
import { advanceChapterTwoDemo,chapterTwoDemoStart } from './housing-ch2-demo-state.mjs';
import { chapterTwoRoomTask } from './housing-ch2-demo-data.mjs';
import { chapterTwoDemoFocus,housingCh2DemoScreen } from './housing-ch2-demo-ui.mjs';
import './housing-ch2-demo.css';
import { rentWallScreen } from './housing-rent-wall-ui.mjs';
import { rentEndingScreen } from './housing-rent-ending-ui.mjs';
import { createIntroTrailer } from './intro-trailer.mjs';
import { animateDiaryPaper } from './diary-paper.mjs';
import { inspectPaperLine,investigationCoordinates } from './paper-investigation.mjs';
import { investigationHints } from './clue-hints.mjs';
import { investigationView } from './investigation-view.mjs';
import { availableOfficeArtwork,housingNotebookItems,officeArt } from './office-investigation.mjs';
import { housingOfficeDocs,housingPhoneClock } from './housing-ch1.mjs';
import { thirdDeck,thirdFlyer,thirdNames,thirdRules } from './chapter-three-script.mjs';
import { createSeoulFlow } from './chapter-three-flow.mjs';
import { seoulDayNumber, seoulEndingName, seoulUnlocked } from './chapter-three.mjs';
import { streetTitle } from './chapter-two-ui.mjs';
import { answerRentQuestion, cards, cardsFor, chapterTwoPreview, choiceDialogue, chooseJob, cleared, complete, confirmRentNotice, currentQuest, defaultProfile, level,
  mainCleared,nextRentQuestion, npcName, objective, normalizeProfile, questDecision, quests, readSave, recruit, rentCheckContent, rentQuestAvailable,
  rentRetryFields, retryRentAnswer, startChapter, trackedObjective, writeSave } from './chapter.mjs';
import { dialogueLines, esc, overlayContent, readFinanceAmount, readFinances, readProfile, refreshFinanceInput, refreshIdentity,
  myCards,settlementButton,settlementFooter,settlementHead } from './interface.mjs';
import { cameraPitch, clampZoom, clearOrbitDistance, coastOrbit, coastTilt, defaultCameraYaw, defaultPitch, joystickOffset,
  easeCameraFollow, nextZoom, normalizeAngle, orbitDrag, roomPitchRange, tiltDrag, townPitchRange } from './world-camera.mjs';
import { addCard, advanceRoom, careerRoutes, decideRumor, depthOf, depthPatch, findClue, finishFriend, finishHidden,
  hiddenQuests, investigations, namedFriends, noteFailure, presentCard, readInternet, roomAt, roomLabel,
  spendTime, strengthen } from './depth-state.mjs';
import { cellUnder, personalRoom, roomActions, roomSpots, updateRoomEdit } from './personal-room.mjs';
import openingImages from './opening-images.mjs';
import { cafeTable } from './cafe-table.mjs';
import { cardHand } from './card-hand.mjs';
import { hitStopSeconds, impactSeverity, trafficPose } from './incident-motion.mjs';
import { createFeedback, gameWon } from './play-feedback.mjs';
import { carEnforcement, createGameAudio } from './game-audio.mjs';
import { thoughtTiming, thoughts } from './inner-thought.mjs';
import { chapterOneLocked, guidanceHelp, townUnlockedMessage } from './chapter-one.mjs';
import { groundGuide } from './guide-arrows.mjs';
import { characterGap,personalStep,separateSpawn } from './personal-space.mjs';
import { roomExitTransition } from './room-transition.mjs';
import { chance } from '../simulation/rules.mjs';
import { campusAction as applyCampusAction, campusLife, canSocialize, historyLine } from './campus-life.mjs';
import { acknowledgeMini, available, currentLesson, lessons, miniLessons, tutorialOf, tutorialRecord, tutorialStart } from './tutorial.mjs';
import { allTransitLayers, bicycleSpeedMultiplier, bicycleStations, busItinerary, gameBusLines, runSpeedMultiplier,
  transitLayers, transitSite, transitSites, transportCards } from './transit-map.mjs';
import { beginBike, guidanceDistance, longGuidanceDistance, markSubscription, ridePlan, setLongTripPrompt, spendQuickRide, transitOf, voteOnIeung } from './transit-state.mjs';
import { activateDiary, hiddenEndingPages, daysUntil, diaryByDeadline, diaryCardIds, diaryChapter, diaryChapterSettled, diaryEnabled, diaryEntries, diaryEntry, diaryFragment, focusDiaryLens,
  diaryOf, diaryPage, diaryPatch, diarySearch, diarySearchCost, diaryStage, findDiaryClue, hearDiaryRumor,
  readDiarySearch, recommendedDiary, recoverDiaryFragment, restoreDiaryPage, rewriteDiary } from './diary-state.mjs';
import { diaryScenes } from './diary-stories.mjs';
import { lensLocation, lensScene, lensVantage } from './diary-lens.mjs';
import { copyText, createFriendTest, friendReport } from './friend-test.mjs';
import { storyEnding } from './ending-view.mjs';
import { walkingOrigin } from './guidance-origin.mjs';
import { guidanceGrid,guidancePlan,warmGuidance } from './guidance-client.mjs';
import { modestDevice,renderBudget,takeWebGL } from './render-budget.mjs';
import { policyDate } from './policy-clock.mjs';
import { backupCode,backupText,isPreviousSave,needsSettlementRestart } from './save-format.mjs';
import { playerAccessibility } from './accessibility.mjs';
import { paintRideControls,ridePresentation } from './ride-presentation.mjs';
import { collectDiaryCards,finishDiaryQuest,sleepThroughDiaryDay,submitDiaryLoan,updateDiaryAfterChapterTwo } from './diary-progression.mjs';
import { advanceHousingIntro,checkHousingTask,checkoutDue,firstHousingDiary,firstHousingQuest,housingKind,housingPatch,
  lastTrainDue,leaveDormForRoom,moveFromCommute,rentalOptionDue,resolveLastTrain,sealHousingQuest,storeDormLuggage,vacationDiary } from './housing-story.mjs';
import { firstHousingTitle,neighborLines,roommateGreeting } from './housing-ui.mjs';
import { createSettlementFlow,destinations as settlementDestinations,rebuttalLayout,settlementEndingPage } from './settlement-flow.mjs';
import { categoryById } from './episode-data.mjs';
import { episodeCardLocked } from './episode-state.mjs';
import { collectRoadSpot,queueRoadSpots,settlementActive,settlementAppLock,settlementFree,settlementOf,settlementPatch,
  settlementRank,settlementStability,settlementWalking,startSettlement,unreadRoadSpots } from './settlement-state.mjs';
import { createNeighborhoodCast,createSettlementMentor,settlementTipBoard,settlementContractRoom,settlementFlyerPole } from './settlement-stage.mjs';
import { changedFutureNotice,settlementOverlay } from './settlement-ui.mjs';
import { canonicalRoadId,contract,contractCountdown,realOpenInputs,roadAnswerMs,roadOfferMs,roadSpotsForLeg,settlementMentorName,settlementScript,settlementSpots } from './settlement-data.mjs';
import { canOpenRealBenefits,realOpenScreen } from './real-open.mjs';
import { dueTemptation,enterFreeTime,freeChapter,immunityTitle,noteFreeActivity,resolveTemptation } from './free-time.mjs';
import { calculateWages,savedWageInputs,wageCalculatorKey } from './wage-calculator.mjs';
import { findHanmadiIssue,findHanmadiSide,hanmadiAfterEnding,hanmadiCard,hanmadiName,hanmadiShare } from './hanmadi.mjs';
import { alleyTipAnchor,centerJourney,centerJourneyPose,contractEntry,mentorMeet,mentorPoint,mentorTalkPosition,officeEntry,
  roadSpotRadius,settlementStarts,yuriMeet,yuriPoint } from './settlement-route.mjs';
import { iconLabels } from './icon-labels.mjs';
import { gameplayLearning } from './gameplay-learning.mjs';
import { demoStorage,isDemoMode } from './demo-mode.mjs';
import { runDemoTeaser } from './demo-teaser.mjs';
import { endingSurveyUrl } from './ending-survey.mjs';

const $ = selector => document.querySelector(selector);
const root = $('#preview'), surface = $('#world'), markerLayer = $('#markers'), sheet = $('#overlays');
const params=new URLSearchParams(location.search);
const demoMode=isDemoMode(params);
const surveyUrl=endingSurveyUrl(params);
const chapterOneTeaser=demoMode||!!surveyUrl;
const demoSession=demoMode?demoStorage():null;
const portraitAudit=!demoMode&&__TEUM_PORTRAIT_AUDIT__;
const hotspotEdit=!demoMode&&params.get('hotspot_edit')==='1';
const arrivals=messageArrivals(sheet,{instant:demoMode});
bindPhoneUnlockGesture(sheet);
bindFuturePhoneDismiss(sheet,closeFuturePhone);
const settlementClock=$('#settlement-clock'),settlementPin=$('#settlement-pin');
const mentorCaption=$('#settlement-mentor-label');
mentorCaption.textContent=settlementMentorName;
const settlementHint=$('#settlement-hint');
const loadingScreen=$('#app-loading');
performance.mark('game-module');
let modelReady=false;
const coach=$('#coach');
const map = $('#minimap'), context = map.getContext('2d'), joystick = $('#joystick');
const reduced=playerAccessibility(document.documentElement,safeStorage());
const healthGuide=healthGuidePreference(safeStorage());
const livePhoneBanners=phoneBanners($('#future-phone-notice'),reduced,esc);
const audio=createGameAudio(safeStorage());
const introTrailer=createIntroTrailer({storage:safeStorage(),motion:reduced,sound:audio.settings,demoMode,
  onOpen:()=>audio.backgrounded(true),onClose:()=>{
    audio.backgrounded(document.hidden);
    if(demoMode&&!game)beginChapterOne({housing:'월세',name:'',age:null});
  }});
audio.backgrounded(document.hidden);
const soundToggle=$('#sound-toggle');
const quietPanels=new Set(['dialogue','phone','c3-phone','sound-settings']);
const movementHudKey='teum.movement-hud.v1';
const rideSkipKey='teum.ride-skip.v1',rideVeil=$('#ride-veil');
let showMovementHud=false;
let alwaysSkipRides=false;
try {showMovementHud=safeStorage()?.getItem(movementHudKey)==='1';}catch { /* Use the default when storage is unavailable. */ }
try {alwaysSkipRides=safeStorage()?.getItem(rideSkipKey)==='1';}catch { /* Use the default when storage is unavailable. */ }
const testMode=!demoMode&&params.get('test')==='1';
const showDeveloperTools=!demoMode&&(testMode||import.meta.env.DEV||portraitAudit);
const previewChapterTwo=!demoMode&&!testMode&&params.get('preview')==='chapter2';
const testSecond=testMode&&params.get('chapter')==='2';
const testThird=testMode&&['3','ending'].includes(params.get('chapter'));
const testHidden=testThird&&params.get('chapter')==='ending'&&params.get('hidden')==='1';
const testSecondFlyer=params.get('no_flyer')!=='1';
const useAidStory=aidStory.enabled&&!(testMode&&params.get('chapter2_version')==='2');
const useHousingRent=housingRentStory.enabled&&!(testMode&&(params.has('chapter')||
  params.get('chapter2_version')==='2'||params.get('housing_version')==='semester'));
const legacyHousingRent=testMode&&params.get('housing_version')==='legacy';
const smallMapEnabled=!(testMode&&params.get('small_map')==='0');
const compactOsmArt=smallMapEnabled&&!(testMode&&params.get('alley_art')==='simple');
const housingChapterV2=!(testMode&&(params.get('housing_ch1')==='legacy'||!smallMapEnabled));
const alleyStickKey='teum.alley-stick.v1';
const alleyWalkHintKey='teum.alley-walk-hint.v1';
const clueHintsKey='teum.clue-hints-always.v1';
let alwaysClueHints=false;
try {alwaysClueHints=safeStorage()?.getItem(clueHintsKey)==='1';} catch { /* Use the timed hints. */ }
const syncClueHints=investigationHints(sheet,()=>alwaysClueHints);
const syncInvestigationView=investigationView(sheet,()=>gameplayHelp.scene.layout());
let alleyStick=true,walkHintSeen=false;
try {
  alleyStick=safeStorage()?.getItem(alleyStickKey)!=='0';
  walkHintSeen=safeStorage()?.getItem(alleyWalkHintKey)==='1';
} catch { /* Keep the in-session defaults. */ }
function claimAlleyWalkHint() {
  if(walkHintSeen)return false;
  walkHintSeen=true;
  try {safeStorage()?.setItem(alleyWalkHintKey,'1');} catch { /* Keep the hint dismissed for this session. */ }
  return true;
}
const isHousingStory=state=>!!state&&(!!state.housingRent||useHousingRent&&!state.chapterTwo&&!state.chapterThree);
const useHousingAlley=()=>smallMapEnabled&&isHousingStory(game);
const housingPhones=()=>housingChapterV2&&isHousingStory(game)&&selectedAlleyEpisode==='housing';
const focusHousingStory=state=>{
  if(!isHousingStory(state))return false;
  if(state.housingRent)return state.housingRent.scene!=='done';
  const record=settlementOf(state);
  return !!record&&record.phase!=='black'&&(record.phase!=='done'||!!record.moveIn);
};
const key=testThird?'teum.chapter3.test.v2.'+params.get('chapter')+(testSecondFlyer?'':'.no-flyer')+(testHidden?'.hidden':''):
  testSecond?(useAidStory?'teum.chapter2.test.v31':'teum.chapter2.test.v2'+(testSecondFlyer?'':'.no-flyer')):
    testMode?'teum.chapter1.test.v1':previewChapterTwo?'teum.chapter2.preview.v1':'teum.chapter1.v1';
const alleyEpisodeKey=key+'.episode';
const housingLessonPrefix=testMode?'teum.test.':'teum.';
const housingLessonKey=housingLessonPrefix+'housing-tutorial.v3';
let housingLessonStep=0;
try {
  const saved=safeStorage()?.getItem(housingLessonKey);
  const old=Number(safeStorage()?.getItem(housingLessonPrefix+'housing-phone-lesson.v2'));
  const value=saved!=null?Number(saved):old>=7?housingLessonDone:old>=6?5:Math.min(3,old);
  if(Number.isInteger(value)&&value>=0&&value<=housingLessonDone)housingLessonStep=value;
} catch { /* Use the in-session lesson state. */ }
let selectedAlleyEpisode='housing';
try {if(safeStorage()?.getItem(alleyEpisodeKey)==='health')selectedAlleyEpisode='health';} catch { /* Use the selected episode for this session. */ }
const friendTest=testMode?createFriendTest(safeStorage()):null;
function safeStorage(){
  try {
    // Opening the shared survey link starts a tab-scoped playthrough with its own intro and progress.
    return demoSession??(surveyUrl?sessionStorage:localStorage);
  } catch { return null; }
}
const gameplayHelp=gameplayLearning(root,safeStorage(),testMode?'teum.gameplay-help.test.v1':'teum.gameplay-help.v1',
  ()=>reduced.matches?0:glassMs);
const fpsKey='teum.dev.fps';
let fpsEnabled=false;
try {fpsEnabled=showDeveloperTools&&safeStorage()?.getItem(fpsKey)==='1';} catch { /* Storage can be disabled. */ }
const playerLook='clay';
const fpsReadout=$('#fps-readout');
fpsReadout.hidden=!fpsEnabled;
let fpsOrigin=0,fpsFrames=0,mapIntroSeen=false;
const keyboard = new Set(), stick = new T.Vector2(), pointer = new T.Vector2();
const camera = new T.PerspectiveCamera(39,1,.06,120);
const heroDetail=demoMode||params.get('detail')!=='0';
const villaDoor=osmAlleys.housing.places.find(site=>site.id==='villa').door;
const street = osmStreetScene(heroDetail?(compactOsmArt?{x:villaDoor[0],z:villaDoor[1]}:contractEntry):null), interiors = new Map();
const drawGroundGuide=groundGuide(street);
let arrowRoute=null,arrowLessonMeters=0;
let auditWalkMultiplier=1;
const walkHelp=guidanceHelp();
performance.measure('월드 씬 객체 초기화','game-module');
const groundEffects=groundFeedback(street);
const portraits=portraitStage({canRender:()=>!!renderer});
const playerRim=new T.PointLight('#ffd8ad',1.45,2.1,2);
street.add(playerRim);
const mobilityProps=createMobilityProps(street);
const rideRig=new T.Group();
street.add(rideRig);
let playerScooter,playerBicycle;
const avatars = new Map();
const playerShadow = contact(street,1.28,.92,0,0,.76);
const coachArrow=new T.Mesh(new T.ShapeGeometry(new T.Shape().moveTo(0,.55).lineTo(-.31,-.04)
  .lineTo(-.11,-.04).lineTo(-.11,-.42).lineTo(.11,-.42).lineTo(.11,-.04).lineTo(.31,-.04).closePath()),
  new T.MeshBasicMaterial({color:'#f1d58c',transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}));
coachArrow.rotation.x=-Math.PI/2;coachArrow.visible=false;street.add(coachArrow);
const position = new T.Vector3(byPlace.home.doorX,0,byPlace.home.doorZ);
const direction = new T.Vector3(), ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0,1,0),0);
const eye = new T.Vector3(), aim = new T.Vector3(), focus = new T.Vector3(), projected = new T.Vector3();
const followVelocity=new T.Vector3();
const routeMaterial = new T.LineDashedMaterial({ color:'#b2ede0',dashSize:.21,gapSize:.13,transparent:true,opacity:.95,depthTest:false });
const guideCrossing=new T.Group();
const guideStripe=new T.PlaneGeometry(1,1);
const guideStripeMaterial=new T.MeshBasicMaterial({color:'#b2ede0',transparent:true,opacity:.72,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
for(let i=0;i<7;i++) {
  const stripe=new T.Mesh(guideStripe,guideStripeMaterial);
  stripe.rotation.x=-Math.PI/2;
  guideCrossing.add(stripe);
}
guideCrossing.visible=false;
street.add(guideCrossing);
const glow = new T.Mesh(new T.CylinderGeometry(.077,.25,2.85,18,1,true),new T.MeshBasicMaterial({color:'#dff4b9',transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide}));
const ring = new T.Mesh(new T.RingGeometry(.37,.49,32),new T.MeshBasicMaterial({color:'#dff0ae',side:T.DoubleSide,transparent:true,opacity:.82}));
ring.rotation.x=-Math.PI/2;
const targetLight = new T.Group();
glow.position.y=1.43;
targetLight.add(glow,ring);
street.add(targetLight);
const ambient = [
  { cast:'youngWoman', place:byPlace.home, offset:[-7,-2], speed:1.04 },
  { cast:'youngMan', place:byPlace.office, offset:[2,10], speed:.94 },
  { cast:'elder', place:byPlace.station, offset:[9,4], speed:.89 },
  { cast:'youngMan', place:byPlace.campus, start:[-5.8,-3.2], offset:[-3.8,-5.2], speed:.88 },
  { cast:'boy', place:byPlace.office, offset:[-9,4], speed:.81 },
  { cast:'youngWoman', place:byPlace.hall, offset:[7,10], speed:1.16 },
  { cast:'elder', place:byPlace.home, offset:[12,6], speed:.70 },
  { cast:'girl', place:byPlace.campus, start:[-7.1,-9.7], offset:[-5.1,-11.7], speed:1.05 },
  { cast:'youngMan', place:byPlace.campus, start:[4.6,-5.8], offset:[6.6,-7.8], speed:.96 },
  { cast:'youngWoman', place:byPlace.campus, start:[5.9,-9.7], offset:[7.9,-11.7], speed:.84 },
  { cast:'boy', place:byPlace.station, offset:[-14,5], speed:.85 },
  { cast:'youngWoman', place:byPlace.home, offset:[1,-10], speed:1.09 },
  { cast:'elder', place:byPlace.office, offset:[-5,7], speed:.82 },
  { cast:'youngMan', place:byPlace.railBridge, start:[-5,-3], offset:[3,5], speed:.94 },
  { cast:'girl', place:byPlace.railBridge, start:[5,6], offset:[-2,-2], speed:.83 },
  { cast:'youngWoman', place:byPlace.underpass, start:[8,0], offset:[16,4], speed:1.02 },
  { cast:'youngMan', place:byPlace.business, start:[1,4], offset:[-9,5], speed:.98 },
  { cast:'youngWoman', place:byPlace.hall, start:[4,-5], offset:[8,-12], speed:.91 },
];
for(const person of ambient)person.anchor={x:person.place.doorX,z:person.place.doorZ};
let animateTown=false;
function wakeResident(person,index) {
  if(person.track)return;
  const {x,z}=person.anchor;
  const [dx,dz]=person.start??[0,0];
  person.route=routeMeasure(pedestrianRun([x+dx,z+dz],[x+person.offset[0],z+person.offset[1]]));
  person.track=initializeWalker(person,index);
  person.model=createNeighborhoodCast(street,person.cast,{shadow:false});
  person.model.root.scale.setScalar(index?.83:.87);
}
let patrols=[],policeModels,enforcement,patrolReview=false;
const permanentStreet=[{x:points.yuri.at[0],z:points.yuri.at[2]}];

let game, renderer, player, busTrip, pendingMount, busYielding=false;
let needsSaveRecovery=false;
let saveUpgradePending=false;
let running=false,runDistance=0,bikePushing=false;
let safeTrip=null, scooterPushing=false, safeThisFrame=false, guidanceTime=0, crossingOffer=[], guidanceConnection=null, blockedCrossings=new Set();
let busExitTarget=null;
const transitLayerKey='teum.transit.filters';
let shownTransit=allTransitLayers;
try {
  const saved=JSON.parse(safeStorage()?.getItem(transitLayerKey)??null);
  if(Array.isArray(saved))shownTransit=allTransitLayers.filter(layer=>saved.includes(layer));
} catch { /* Sessions with blocked storage still show the layers. */ }
const transitGlyphs=Object.fromEntries(allTransitLayers.map(layer=>[layer,new Path2D(transitLayers[layer].drawing)]));
let view='inside', place='home', outsideView='overhead', panel=null, pendingLevel=false, guide='', routeLine;
let roomOpen=false,roomThird=false,roomScene,roomDraft,roomPlayer,roommate,roomDorm,roomFacing=0,roomTarget=null,roomNear='';
let pendingDiaryRewrite='';
let roomCell=null, datingScene;
let coachKey='',coachNode,lastInput=performance.now(),questAt=lastInput,questHint='',hintGiven=false,nextLearning=0;
let orbitLessonStart=0,zoomLessonStart=0;
const roomPosition=new T.Vector3(0,0,1.69);
const cameraKey='teum.camera.zoom';
let zoom=1,zoomShown=1,orbitVelocity=0,orbitTravel=0,zoomChanges=0,pinch;
let townTilt=null,shoulderTilt=null,roomTilt=defaultPitch,tiltVelocity=0,lastLookPress=null;
const roomYaw=Math.atan2(1.10,6.61),roomOrbitRadius=Math.hypot(1.10,5.04,6.61);
const eyeArm=new T.Vector3();
try {zoom=zoomShown=clampZoom(Number(safeStorage()?.getItem(cameraKey))||1);}catch { /* The camera still works with storage disabled. */ }
let width=1, height=1, yaw=defaultCameraYaw, shoulder=0, angleSnap=true, walkPath=[], meters=0, gesture, stickId;
let haedeunApproach=0;
const cameraTouches=new Map();
let lastTime=0, nextMap=0, nextMeasure=0, isMoving=false, priorNear='', returnFocus=null, previousMarker='';
let openingTimer, openingDirector, openingLoad, freezeUntil=0, nextRideSave=0;
let housingCutDraw,housingCutLoad;
let roadEntry=false, roadSeconds=0, nextRisk=0, recoveryUntil=0, hornAt=-Infinity, gaveHorn=false, hornCount=0;
let roadTicket=null,impact=null;
let moveBlock='';
let roomReviewProgress;
const feedback=createFeedback(root,reduced,{unlockSound:audio.keyChime});
const exitTransition=roomExitTransition(root);
const roomActionLayer=$('#room-actions'), impactSpeech=$('#impact-speech');
const thoughtBox=$('#thought'),thoughtToggle=$('#tracker'),thoughtLine=$('#thought-line'),thoughtGoal=$('#thought-goal');
const thoughtGo=$('#thought-go'),thoughtTimer=thoughtTiming(),thoughtProjection=new T.Vector3();
const thoughtEvents=new Set(['glitch','reward','party','key','c2-street','c2-street-result','incident-result','level']);
let thoughtOpen=false,thoughtShift=0,thoughtTop=Infinity,streetPeople=[],facingNpc=null;
const projectedLabel=new T.Vector3();
const roomLabelWidths=new WeakMap();
let roomActionArrival=null, phoneNotice, phoneNoticeTimer, lastMessageSignature, phoneNoticeNumber=0;
let futurePhoneClockTimer;
let parkedStoryPhone;
let roomIntroUntil=0,roomSelection=null;
let renderedGoal=null;
for(const [id,{label}] of Object.entries(roomActions)) {
  const control=document.createElement('button');
  control.type='button';control.dataset.roomAction=id;
  control.innerHTML='<i aria-hidden="true"></i><span></span>';
  control.lastElementChild.textContent=label;
  control.setAttribute('aria-label',label);
  roomActionLayer.append(control);
}
const roomLabelObserver=new ResizeObserver(entries=>{
  for(const {target,contentRect} of entries) {
    if(contentRect.width)roomLabelWidths.set(target,target.offsetWidth/2);
  }
});
for(const control of roomActionLayer.children)roomLabelObserver.observe(control);
const labels=$('#building-labels');
const campusLabels=new Map();
const labelSites=[...new Map([...places,...campusBuildings].map(site=>[site.id,site])).values()];
let labelOrder=labelSites,labelOrderAt={x:Infinity,z:Infinity},labelOrderGoal='';
for(const building of labelSites){const pin=document.createElement('span');pin.textContent=building.name??building.title;pin.hidden=true;labels.append(pin);campusLabels.set(building.id,pin);}
const zoomDestination=document.createElement('span');
zoomDestination.className='zoom-destination';zoomDestination.hidden=true;labels.append(zoomDestination);
const budget=renderBudget(devicePixelRatio);
let resolutionSettled=false;
playerRim.visible=!modestDevice;
let routeCache, fpsAverage=17, qualityRadius=modestDevice?33:51, reducedDetail=modestDevice, nextQuality=0, nextShadow=0, lastScene;
const markerControls=new Map();
let cafeYuri;
let mentor,contractRoom,taeoWalking,mentorLeavingAt=0;
const mapBase=document.createElement('canvas');mapBase.width=map.width;mapBase.height=map.height;
const minimapPoint=drawBase(mapBase.getContext('2d'),map.width,map.height,{defer:true});
const mapDensity=Math.min(devicePixelRatio||1,2);
map.width=Math.round(mapBase.width*mapDensity);map.height=Math.round(mapBase.height*mapDensity);

function actor(id, scene) {
  const point=points[id];
  const model=createNeighborhoodCast(scene,id);
  model.root.position.set(...point.at);
  if (id==='yuri') model.root.rotation.y=-.26;
  avatars.set(id,model);
}
actor('yuri',street);
actor('landlord',street);
actor('neighbor',street);
avatars.get('neighbor').root.rotation.y=-.30;
permanentStreet.push(avatars.get('landlord').root.position);
permanentStreet.push(avatars.get('neighbor').root.position);
function placeLandlord() {
  const model=avatars.get('landlord'),home=byPlace[housingPlace(game?.personal)];
  model.root.position.set(...gamePoint('landlord',game?.personal).at);
  model.root.rotation.y=home.angle+.48;
  model.root.visible=housingKind(game?.personal)==='rent';
  avatars.get('neighbor').root.visible=model.root.visible;
}
const busGrandma=createNeighborhoodCast(street,'grandma');
const stopX=byPlace.stop.doorX+1.2,stopZ=byPlace.stop.doorZ+.5;
const busBench=sidewalkPoint(stopX,stopZ,7)??{x:stopX,z:stopZ};
busGrandma.root.position.set(busBench.x,groundHeight(busBench.x,busBench.z),busBench.z);
busGrandma.root.rotation.y=.34;
permanentStreet.push(busBench);

function sceneFor(id) {
  if (!interiors.has(id)) {
    const scene=chapterInterior(id);
    for (const [name,point] of Object.entries(points)) if (name!=='prof'&&gamePoint(name,game?.personal).place===id&&point.type==='npc') actor(name,scene);
    if (id===professorPlace(game?.personal)) actor('prof',scene);
    if (id==='cafe') {
      cafeYuri=createNeighborhoodCast(scene,'yuri');
      cafeYuri.root.position.set(-.69,0,-1.07);cafeYuri.root.rotation.y=.20;
      avatars.get('minji').root.position.set(1.43,0,-1.43);
      avatars.get('taeo').root.rotation.y=-.17;
    }
    interiors.set(id,scene);
  }
  return interiors.get(id);
}

function addPlayer(profile) {
  const rotation=player?.root.rotation.y??0;
  player?.dispose();
  const visual=createPlayerVisual(street,profile,{mode:playerLook});
  player=visual;
  root.dataset.playerModel=visual.root.userData.modelMode;
  visual.ready.then(()=>{if(player===visual){root.dataset.playerModel=visual.root.userData.modelMode;modelReady=true;}});
  root.dataset.playerOutfit=profile.playerOutfit;
  root.dataset.playerPreset=profile.preset??'';
  root.dataset.playerArt=visual.root.name;
  player.root.rotation.y=rotation;
  player.root.position.copy(position);
}

try {
  const raw=safeStorage()?.getItem(key)??null;
  saveUpgradePending=needsSettlementRestart(raw)||(key==='teum.chapter1.v1'&&isPreviousSave(raw));
  if(raw!==null&&!saveUpgradePending) {
    game=readSave(raw);
    needsSaveRecovery=!game;
    if(game) {
      if(chapterOneLocked(game)&&['ride','hospital','incident','notice'].some(kind=>game.mobility[kind]))
        game={...game,mobility:{...game.mobility,ride:null,hospital:null,incident:null,notice:null}};
      const normalized=writeSave(game);
      if(normalized!==raw)try {safeStorage()?.setItem(key,normalized);}catch { /* Continue from the loaded state. */ }
    }
  }
} catch { /* Storage can be disabled. */ }
if(game?.chapterThree&&!isThirdV2(game)&&!isWallChapter(game))game=startThirdV2(game,futureStory(game).meters);
if (game) {
  placeLandlord();
  initializePatrols();
  place=insidePlaces.some(item=>item.id===game.place) ? game.place : '';
  view=place?'inside':'overhead';
  const [x,z]=game.position;
  if(place||game.mobility.ride?.type==='bus')position.set(x,groundHeight(x,z),z);
  else setWalkPosition(x,z);
  meters=Number(game.meters)||0;
  if (game.mobility.ride?.type==='bus') setBusTrip(game.mobility.ride);
}
else if((previewChapterTwo||testSecond||testThird)&&!needsSaveRecovery) {
  game=chapterTwoPreview(today());
  game=secondPreview(game,testSecond?testSecondFlyer:testThird);
  if(useAidStory&&!testThird)game=startAidChapter({...game,chapterTwo:undefined});
  if(testThird) {
    if(testSecondFlyer)game=settlementPatch(game,{roadSpots:[...settlementOf(game).roadSpots,thirdFlyer]});
    game={...game,cards:[...new Set([...game.cards,'jeonip','fixed_date','min_wage','labor_contract'])],chapterTwo:{...game.chapterTwo,
      phase:'complete',scene:'ending/chapter_card',paid:true,wageFixed:true,contractSigned:true,awards:['wage','contract','refuse','safe','holiday'],
      rebuttal:{...game.chapterTwo.rebuttal,evidence:['clue_short_contract','clue_attendance']}}};
    game=startThirdV2(diaryPatch(game,{fragments:[1,2]}),futureStory(game).meters);
    if(params.get('chapter')==='ending')game={...game,chapterThree:{...game.chapterThree,phase:'world',scene:'ending/diary_rewrite',
      ticket:'itx',area:'yeouido',path:'job',deposit:true,priority:true,internFixed:true,awards:['deposit','priority','intern'],
      rebuttal:{...game.chapterThree.rebuttal,evidence:['clue_proxy_photo','clue_intern_term']}}};
    if(testHidden) {
      game={...game,chapterThree:{...game.chapterThree,scene:'ending/breadcrumb',phase:'ending',received:today()}};
      game=diaryPatch(game,{fragments:[1,2,3],rows:Object.fromEntries(hiddenEndingPages.map(({id})=>[id,{open:true}]))});
    }
  }
  place=game.place;
  position.set(game.position[0],0,game.position[1]);
  initializePatrols();
}
addPlayer(game?.personal || defaultProfile());
if(view==='inside')sceneFor(place || 'home');
let initialWorldReady=view==='inside';
if(initialWorldReady)street.userData.warmSurroundings();
else {
  performance.mark('world-request');
  street.userData.prepare(position.x,position.z).then(()=>{
    initialWorldReady=true;
    performance.measure('시작 구역 메시 가져오기','world-request');
  });
}

const webGL=takeWebGL();
if(webGL)try {
  renderer=new T.WebGLRenderer({...webGL,antialias:true,stencil:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(budget.initialRatio);
  root.dataset.renderRatio=String(budget.initialRatio);
  renderer.localClippingEnabled=true;
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.NeutralToneMapping;
  renderer.toneMappingExposure=.98;
  renderer.shadowMap.enabled=!modestDevice;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.domElement.setAttribute('aria-hidden','true');
  surface.append(renderer.domElement);
  root.dataset.renderer='three-webgl';
  loadingScreen.querySelector('progress').value=70;
} catch (error) {
  console.error(error);
}
if(!renderer) {
  $('#unavailable').hidden=false;
  loadingScreen.hidden=true;
}

function resize() {
  const rect=surface.getBoundingClientRect();
  width=rect.width; height=rect.height;
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  renderer?.setSize(width,height,false);
  alley.sizeChanged();
  if(thoughtOpen)measureThought();
  angleSnap=true;
}

function showMapIntro() {
  if(settlementActive(game)||episodeAlleyArea())return;
  if(mapIntroSeen)return;
  mapIntroSeen=true;
  const notice=$('#map-intro');
  notice.hidden=false;
  setTimeout(()=>{notice.hidden=true;},3000);
}

function toggleFPS() {
  fpsEnabled=!fpsEnabled;
  try {safeStorage()?.setItem(fpsKey,fpsEnabled?'1':'0');} catch { /* The toggle works for the current page. */ }
  fpsFrames=0;fpsOrigin=0;
  fpsReadout.hidden=!fpsEnabled;
  fpsReadout.textContent='– FPS';
  setPanel(panel);
  sheet.querySelector('[data-action="toggle-fps"]')?.focus({preventScroll:true});
}

function save({quietFeedback=false}={}) {
  if (!game) return;
  game=noteFreeActivity(game);
  feedback.update(game,{quiet:quietFeedback});
  const future=diaryOf(game).messages;
  const message=game.messages.at(-1);
  const signature=JSON.stringify([game.messages.length,message]);
  const previousNotice=phoneNotice;
  if(lastMessageSignature) {
    if(future.length>lastMessageSignature.future) {
      const latest=future.at(-1);
      if(latest?.text)phoneNotice=[latest.from??futurePhoneName,latest.text,++phoneNoticeNumber];
    } else if(signature!==lastMessageSignature.signature&&message)phoneNotice=[message[0],message[1],++phoneNoticeNumber];
  }
  lastMessageSignature={signature,future:future.length};
  if(phoneNotice&&phoneNotice!==previousNotice)livePhoneBanners.show('message/'+phoneNotice[2],{app:phoneNotice[0],text:phoneNotice[1]});
  game={...game,place:place || 'street',position:[position.x,position.z],meters,
    mobility:{...game.mobility,patrol:patrolSnapshot(patrols)}};
  try { safeStorage()?.setItem(key,writeSave(game)); } catch { /* Privacy modes may disallow storage. */ }
  if(friendTest)recordProgress();
}

function recordProgress() {
  const tutorial=tutorialOf(game),rows=[];
  if(tutorial)for(const [index,{id,name}] of lessons.entries()) {
    if(index>tutorial.step)break;
    const skipped=tutorial.skippedLessons?.includes(id)||index===tutorial.step&&tutorial.skipped;
    rows.push({id,name,status:skipped?'skipped':index===tutorial.step?'active':'done'});
  }
  let missions;
  if(diaryEnabled(game)) {
    const pages=diaryOf(game).rows;
    missions=diaryEntries.filter(row=>pages[row.id]?.open).map(row=>({
      id:row.id,name:row.quest,status:pages[row.id].result==='missed'?'missed':pages[row.id].result?'done':'active',
    }));
  } else missions=Object.values(quests).filter(q=>['accepted','completed'].includes(game.status[q.id])).map(q=>({
    id:q.id,name:q.title,status:game.status[q.id]==='completed'?'done':'active',
  }));
  friendTest.progress(rows,missions);
}

const screenLabels={
  identity:'나 확인하기',opening:'오프닝',commute:'통학 첫날',charger:'충전기',phone:'폰',map:'동네 지도',dialogue:'대화',card:'현실 카드',
  quest:'퀘스트',clear:'1장 엔딩','diary-end':'일기 마지막 페이지','diary-quest':'일기 퀘스트','diary-choice':'일기 선택',
  'diary-rewrite':'나비효과','diary-lens':'미래 렌즈','depth-log':'퀘스트 목록','depth-day':'하루 일정',
  'depth-decor':'내 방 꾸미기','depth-internet':'인터넷','depth-present':'이 카드로 바로잡기','depth-papers':'서류 고르기',
  'c2-accident':'사고 카드 고르기','c2-ending':'2장 엔딩',finances:'나 확인하기','edit-profile':'내 정보 수정',preset:'외모 꾸미기',
  'housing-cut':'통학 오프닝','housing-first':'사는 곳 첫 퀘스트','housing-rental-choice':'통학 중간 점검',
  'housing-last-train':'막차 놓친 날','housing-checkout':'기숙사 퇴사',
  'save-recovery':'저장 복구','save-import':'백업 불러오기','save-reset':'처음부터 다시','player-settings':'설정',
  'settlement-office':'부동산 실내 조사','settlement-office-paper':'부동산 서류','settlement-office-notebook':'조사 수첩',
};
const phoneLabels={home:'홈',lock:'잠금화면',diary:'일기',calendar:'캘린더',search:'검색 기록',messages:'메시지',
  bank:'은행',gallery:'사진첩',lens:'미래 렌즈',hanmadi:hanmadiName,memo:'메모',dex:'도감',guild:'길드',future:'미래 폰'};
function currentScreen() {
  if(panel?.chapter===3)return '3장 · 서울행';
  if(panel?.chapter===2)return '2장 · 종강';
  if(panel?.kind?.startsWith('settlement-'))return settlementDestinations[settlementOf(game)?.phase]?.label??'1장 · 정착';
  let screen=!panel?roomOpen?'내 방':view==='inside'?'건물 안':'동네':screenLabels[panel.kind]??(panel.kind.startsWith('c3-')?'3장 서울행':panel.kind.startsWith('c2-')?'2장 사건':'게임 창');
  if(panel?.kind==='phone')screen+=' · '+(phoneLabels[panel.section??panel.tab]??'홈');
  if(panel?.kind==='card')screen+=' · '+(cardsFor(game)[panel.id]?.t??'상세');
  return screen;
}
function recordScreen() {
  if(!friendTest||['friend-survey','friend-settings','ending-share','player-settings'].includes(panel?.kind))return;
  const area=byPlace[place]?.title??(game?districtOf(position.x,position.z):'시작');
  const screen=currentScreen();
  friendTest.screen(screen,area);
}

function recordChapterOne(moving=isMoving) {
  if(!friendTest)return;
  const mode=panel?.kind==='dialogue'?'dialogue':['phone','diary-end','diary-quest','diary-rewrite','diary-lens'].includes(panel?.kind)?'phone':
    !panel&&moving?'moving':'other';
  friendTest.chapterOne(!document.hidden&&chapterOneLocked(game)?mode:null);
}

function stampMorning() {
  if(!game)return;
  const snapshot=depthPatch({...game,place:place||'street',position:[position.x,position.z],meters},{morning:null,deathPending:false});
  game=depthPatch(game,{morning:writeSave(snapshot)});
}

function rewindMorning() {
  const snapshot=depthOf(game).morning;
  const morning=snapshot&&readSave(snapshot);
  if(!morning)return;
  game=noteFailure(depthPatch(morning,{morning:snapshot,deathPending:false}),'사라진 하루를 아침부터 다시 시작했다.');
  roomOpen=false;roomThird=false;place=insidePlaces.some(item=>item.id===game.place)?game.place:'';
  view=place?'inside':'overhead';
  position.set(game.position[0],place?0:groundHeight(...game.position),game.position[1]);
  meters=game.meters;walkPath=[];busTrip=null;angleSnap=true;recoveryUntil=performance.now()+5000;
  if(game.mobility.ride?.type==='bus')setBusTrip(game.mobility.ride);
  initializePatrols();placeLandlord();setPanel(null);save();hud();updateGuide();
}

function destinationFor(target) {
  const point=gamePoint(target,game?.personal);
  if (!point) return null;
  if (point.place==='street') return {x:point.at[0],z:point.at[2]};
  const named=byPlace[point.place];
  return {x:named.doorX,z:named.doorZ};
}

function setWalkPosition(x,z) {
  const safe=nearestOpen({x,z})??{x:byPlace.home.doorX,z:byPlace.home.doorZ};
  position.set(safe.x,groundHeight(safe.x,safe.z),safe.z);
}

const where = (point,x,z) => Math.hypot((point.x ?? point.doorX)-x,(point.z ?? point.doorZ)-z);
const approaches=Object.fromEntries(Object.values(byPlace).map(item=>[item.id,doorApproach(item)]));
const storyYuriRest=nearestOpen({x:points.yuri.at[0]+4.3,z:points.yuri.at[2]+3.2});
let storeFlyerPole,centerFlyerPole,alleyTipBoard,roadOffer,roadAnswerTimer;
const roadFlyerButton=$('#road-offer');
function hideRoadOffer() {
  roadOffer=null;
  roadFlyerButton.hidden=true;
}
function openRoadTip(id) {
  if(!unreadRoadSpots(game).some(spot=>spot.id===id))return;
  const resumeWalk=panel?null:{trip:safeTrip,path:walkPath};
  hideRoadOffer();
  setPanel({kind:'settlement-tip',id,back:panel,resumeWalk});
  save({quietFeedback:true});
}
function closeRoadAnswer() {
  clearTimeout(roadAnswerTimer);
  const {back,resumeWalk}=panel;
  setPanel(back??null);
  if(resumeWalk) {
    safeTrip=resumeWalk.trip;
    walkPath=resumeWalk.path;
    routeButton(!!safeTrip);
    hud();updateGuide();
  }
}
function answerRoadTip(choice) {
  if(!sheet.querySelector('[data-paper-clue][aria-pressed=true]'))return;
  const next=collectRoadSpot(game,panel.id,choice);
  if(next===game)return;
  game=next;
  save({quietFeedback:true});
  const result={...panel,kind:'settlement-tip-answer',correct:settlementSpots[panel.id].answer===choice};
  setPanel(result);
  roadAnswerTimer=setTimeout(()=>{if(panel===result)closeRoadAnswer();},roadAnswerMs);
}
roadFlyerButton.addEventListener('click',()=>{
  if(!roadOffer||panel||roadFlyerButton.hidden)return;
  if(performance.now()>=roadOffer.until){hideRoadOffer();return;}
  openRoadTip(roadOffer.id);
});
const nearbyDoor = () => view==='inside' ? null : insidePlaces.find(item=>where(item,position.x,position.z)<1.1||
  where(approaches[item.id],position.x,position.z)<.91);
const rideType=()=>game?.mobility.ride?.type;
const nearSite=sites=>view==='inside' ? null : sites.find(site=>where(site,position.x,position.z)<1.87);
function nearbyRental(type) {
  const nearest=view!=='inside'&&nearestRentalSite(type,position);
  return nearest?.near?nearest.site:null;
}
const nearParked=()=>Object.entries(game?.mobility.parked??{}).filter(([,rental])=>where(rental,position.x,position.z)<rentalRadius);
const worldObjective=(id,tracked=false)=>{
  if(!game)return null;
  if(settlementActive(game))return null;
  if(game.housingStory?.leasePending&&(!id||id==='q1'))return objective(game,'q1');
  const selected=id??game.depth?.side;
  if(housingKind(game.personal)!=='rent'&&
    (['q1','rent'].includes(selected)||!selected&&!game.chapterTwo&&game.status.q1!=='completed'))return null;
  const tutorial=tutorialHost();
  if(tutorial&&!id)return {q:quests.q1,target:'landlord',point:tutorial,mark:'!'};
  if(selected&&game.status[selected]!=='completed')return objective(game,selected);
  if(diaryEnabled(game)&&!currentLesson(game)&&!diaryOf(game).playing)return null;
  if(game.chapterTwo)return chapterTwoObjective(game);
  if(game.depth?.route&&mainCleared(game))return null;
  return tracked?trackedObjective(game):objective(game,id);
};

function tutorialHost() {
  if(!game||housingKind(game.personal)!=='rent'||view==='inside'||!['orbit','npc','card'].includes(currentLesson(game)?.id))return null;
  return gamePoint('landlord',game.personal);
}

function paintCoach() {
  const lesson=game&&currentLesson(game);
  const learning=game&&tutorialOf(game);
  const content=lesson?.id==='orbit'?
    `${lesson.hint} ${learning.turned?'회전 ✓':''} ${learning.zoomed?'줌 ✓':''}`:lesson?.id==='card'?
    '집주인에게 말을 걸어 카드를 골라요.':lesson?.hint;
  const key=lesson?`${lesson.id}:${content}`:'';
  coach.hidden=!!panel||!lesson;
  if(coachKey!==key) {
    coachKey=key;
    coach.innerHTML=lesson?`<aside><i aria-hidden="true">☞</i><div><b>[시스템] ${learning.step+1} / ${lessons.length} · ${esc(lesson.name)}</b><p>${esc(content)}</p></div><button type="button" data-coach="skip">건너뛰기</button></aside>`:'';
  }
  const target=lesson?.id==='phone'?game.story.charged?'#phone':'#actions [data-chapter="depth-plug"]':
    lesson?.id==='card'?'.quest-pin':lesson?.target;
  const next=!panel&&target?document.querySelector(target):null;
  if(coachNode!==next) {
    coachNode?.classList.remove('coach-target');coachNode=next;
    coachNode?.classList.add('coach-target');
  }
  coach.dataset.lesson=lesson?.id??'';
}

function tutorialMark(event) {
  if(!game)return;
  const old=currentLesson(game)?.id,next=tutorialRecord(game,event);
  if(next===game)return;
  game=next;
  if(old!=='orbit'&&currentLesson(game)?.id==='orbit'){orbitLessonStart=orbitTravel;zoomLessonStart=zoomChanges;}
  save();
  if(old!==currentLesson(game)?.id){hud();updateGuide();}
  else paintCoach();
}

function startLessons(practice=false) {
  game=tutorialStart(game,practice);
  if(practice) {
    roomOpen=false;place=housingPlace(game.personal);view='inside';
    position.set(byPlace[place].doorX,0,byPlace[place].doorZ);
  }
  setPanel(null);enterPersonalRoom();save();hud();
}

function updateLearning(t) {
  if(settlementActive(game))return;
  if(!game)return;
  const lesson=currentLesson(game);
  const target=worldObjective(undefined,true);
  const signature=[lesson?.id,target?.q.id,target?.target,game.chapterTwo?.phase].join('/');
  if(signature!==questHint){questHint=signature;questAt=t;hintGiven=false;}
  if(lesson?.id==='desk'&&roomOpen&&closestRoomSpot()==='desk'){tutorialMark('desk');hud();}
  const selected=mapState().selected??(target?.point?destinationFor(target.target):null);
  coachArrow.visible=t-lastInput>=15000&&view!=='inside'&&!panel&&!!selected&&!rideType();
  if(coachArrow.visible) {
    const dx=selected.x-position.x,dz=selected.z-position.z,range=Math.max(.1,Math.hypot(dx,dz));
    const x=position.x+dx/range*1.75,z=position.z+dz/range*1.75;
    coachArrow.position.set(x,groundHeight(x,z)+.035,z);
    coachArrow.rotation.z=-Math.atan2(dx,-dz);
    coachArrow.material.opacity=.68+Math.sin(t/360)*.23;
  }
  if(!panel&&view!=='inside'&&!rideType()&&depthOf(game).time>=3&&lastTrainDue(game)) {
    setPanel({kind:'housing-last-train',mandatory:true});return;
  }
  if(!panel&&(lesson||target)&&t-questAt>=120000&&!hintGiven) {
    hintGiven=true;
    const direction=chapterOneLocked(game)?'바닥 화살표나 길 따라 가기를 이용해요.':(target?.point?.name+'에게 가는 길을 지도에서 확인해요.');
    showStreetNotice(`[시스템] ${lesson?.hint??direction}`,'story',6500);
  }
}

function closeTarget(questId) {
  if (!game||rideType()||roomOpen) return null;
  const goal=worldObjective(questId);
  if (!goal?.point) return null;
  if (view==='inside') return goal.point.place===place ? goal : null;
  const point=goal.point;
  if (!['street','stop'].includes(point.place)) return null;
  const spot=destinationFor(goal.target);
  return where(spot,position.x,position.z)<1.08 ? goal : null;
}

function diaryNextStep(row) {
  const stage=diaryStage(game,row.id);
  if(stage==='rumor')return 'rumor';
  if(stage==='clues')return ['person','board','search'].find(id=>!diaryPage(game,row.id).clues?.includes(id));
  if(stage==='ready')return 'final';
}

function recommendedGuide(quest=worldObjective(undefined,true)) {
  if(!game)return '';
  if(settlementActive(game))return settlementWalking(game)?'settlement':'';
  if(firstHousingQuest(game)==='commute'&&game.story.charged&&!currentLesson(game))return 'station';
  if(quest?.point)return 'objective';
  if(currentLesson(game)?.id==='map')return 'office';
  const row=diaryEnabled(game)&&(activeMainDiary()??recommendedDiary(game));
  const step=row&&diaryPage(game,row.id).open&&diaryNextStep(row);
  return step&&diaryLocation(row.id,step)?`diary:${row.id}:${step}`:'';
}

function activeMainDiary() {
  if(!chapterOneLocked(game))return null;
  return diaryEntries.find(row=>row.chapter===1&&row.main&&diaryPage(game,row.id).open&&
    (['rumor','clues'].includes(diaryStage(game,row.id))||diaryByDeadline(game,row.id)));
}

function guideTarget(selection,goal) {
  if(selection==='settlement')return {selected:settlementGoal()};
  const [kind,id,step]=selection.split(':');
  const transit=transitSite(selection)??(kind==='rack'?scooterRacks.find(site=>site.id===id):null);
  const lead=kind==='diary'?diaryLocation(id,step):kind==='lens'?lensLocation(game,id):null;
  const selected=selection==='objective'&&goal?.point?approaches[goal.point.place]??destinationFor(goal.target):lead??transit??approaches[selection];
  return {selected,lead,transit};
}

function syncFollowButton(quest=worldObjective(undefined,true)) {
  const pointer=travelTarget(quest);
  const leaveForTarget=chapterOneLocked(game)&&guide&&pointer&&where(pointer,position.x,position.z)>2;
  $('#follow-route').hidden=!game||view==='inside'&&!leaveForTarget||!(safeTrip&&!safeTrip.manual||pointer);
  $('#go-direct').hidden=!directTravelTarget(pointer);
}

function travelTarget(quest=worldObjective(undefined,true)) {
  return safeTrip?.target??guideTarget(guide,quest).selected??guideTarget(recommendedGuide(quest),quest).selected;
}

function directTravelTarget(target=travelTarget()) {
  if(!game||!target||panel||impact||rideType()==='bus')return null;
  if(view==='inside'||where(target,position.x,position.z)>1.05)return target;
  return null;
}

function mapState(refresh=false) {
  const goal=game&&worldObjective(undefined,true);
  const target=goal?.point ? {...destinationFor(goal.target),mark:goal.mark,
    label:byPlace[goal.point.place]?.short??goal.point.name} : null;
  const explicit=guideTarget(guide,goal);
  const {selected,lead,transit}=explicit.selected?explicit:guideTarget(recommendedGuide(goal),goal);
  const mode=rideType()??'walk';
  const eligible=mode!=='scooter'||canGuideScooter(game.mobility.ride,game.personal.license);
  const origin=view==='inside'?approaches[place]??position:position;
  const start=mode==='bus'?null:walkingOrigin(origin),needsCenter=mode!=='bus'&&!start;
  const active=safeTrip?.target&&!safeTrip.manual?safeTrip:null;
  const cached=selected&&routeCache?.x===selected.x&&routeCache?.z===selected.z&&routeCache?.mode===mode&&routeCache?.eligible===eligible;
  const changed=cached&&!routeCache.loading&&Math.hypot(routeCache.fromX-origin.x,routeCache.fromZ-origin.z)>(refresh&&!isMoving?.002:3);
  if(!active&&selected&&start&&(!cached||changed)) {
    const preview=cached?(routeCache.plan?{plan:routeCache.plan,origin:routeCache.origin}:routeCache.preview):null;
    const entry={...selected,fromX:origin.x,fromZ:origin.z,origin:{x:start.point.x,z:start.point.z},plan:null,preview,error:false,loading:true,mode,eligible};
    routeCache=entry;
    guidancePlan(start.point,selected,eligible?mode:'walk').then(plan=>{entry.plan=plan;},()=>{entry.error=true;}).then(()=>{
      entry.loading=false;
      if(routeCache!==entry)return;
      if(panel?.kind==='map')setPanel(panel);
      updateGuide();
    });
  }
  const planned=selected&&start&&!active?routeCache:null;
  const plan=active?{path:active.path,complete:!active.partial}:planned?.plan;
  const routeStart=active?active.anchor:plan?planned.origin:planned?.preview?.origin??start?.point??origin;
  return {position:origin,routeStart,guide,target,selected:active?.target??selected,title:active?.target.label??lead?.label??transit?.label??byPlace[guide]?.title,
    originTitle:view==='inside'?byPlace[place]?.title:null,canGuide:!!game,needsCenter,
    exitAndWalk:!!game&&view==='inside',routePending:!!planned&&!plan,routeError:planned?.error,
    layers:shownTransit,ride:mode,eligible,plan,path:plan?.path??planned?.preview?.plan?.path??[]};
}

function paintMap() {
  const {target:objective,selected,path,title}=mapState(),w=mapBase.width,h=mapBase.height;
  context.setTransform(map.width/w,0,0,map.height/h,0,0);
  const locked=chapterOneLocked(game);
  const target=locked&&selected?{...selected,label:selected.label??title??objective?.label??'목적지',mark:objective?.mark??'·'}:objective;
  const angle=view==='shoulder'?shoulder+Math.PI:view==='inside'?0:yaw;
  const pivot=minimapPoint(position.x,position.z), c=Math.cos(angle), s=Math.sin(angle), scale=1.35;
  const onMap=(x,z)=>{
    const [px,py]=minimapPoint(x,z),dx=(px-pivot[0])*scale,dy=(py-pivot[1])*scale;
    return [w*.5+dx*c-dy*s,h*.54+dx*s+dy*c];
  };
  const [playerX,playerY]=onMap(position.x,position.z);
  const goal=target?onMap(target.x,target.z):null;
  const rental=view!=='inside'&&rideType()==='bike'?nearestRentalSite('bike',position):null;
  const rentalGuide=$('#rental-guide');
  rentalGuide.hidden=!rental;
  map.dataset.rentalSite=rental?.site.id??'';
  let rentalPin;
  if(rental) {
    const [x,z]=onMap(rental.marker.x,rental.marker.z);
    const bearing=Math.atan2(z-playerY,x-playerX);
    const arrows=['→','↘','↓','↙','←','↖','↑','↗'];
    const arrow=arrows[(Math.round(bearing/(Math.PI/4))+8)%8];
    const distance=Math.round(rental.distance/osm.scale);
    const line=rental.near?'대여소 도착 · 반납 가능':`가까운 대여소 ${distance}m ${arrow}`;
    if(rentalGuide.textContent!==line)rentalGuide.textContent=line;
    rentalGuide.title=rental.site.label;
    const dx=x-playerX,dz=z-playerY;
    const edge=Math.min(1,(dx<0?playerX-12:w-playerX-12)/Math.max(Math.abs(dx),.01),
      (dz<0?playerY-12:h-playerY-12)/Math.max(Math.abs(dz),.01));
    rentalPin=[playerX+dx*edge,playerY+dz*edge];
  }
  const rect=(x,y,wide,high,color,r=6)=>{context.fillStyle=color;context.beginPath();context.roundRect(x,y,wide,high,r);context.fill();};
  context.fillStyle='#e6dfca';context.fillRect(0,0,w,h);
  context.save();context.translate(playerX,playerY);context.rotate(angle);context.scale(scale,scale);
  context.drawImage(mapBase,-pivot[0],-pivot[1]);context.restore();
  $('#compass svg').style.transform=`rotate(${angle}rad)`;
  context.textAlign='center'; context.textBaseline='middle';
  if (path.length) {
    context.strokeStyle='#487166';context.lineWidth=4;context.setLineDash([5,5]);context.beginPath();context.moveTo(playerX,playerY);
    for (const p of path) context.lineTo(...onMap(p.x,p.z));
    context.stroke();context.setLineDash([]);
  }
  const unit = w / Math.max(1,map.clientWidth);
  const textHeight = 16*unit;
  const nearbyCampus=campusBuildings.filter(building=>where({x:building.doorX,z:building.doorZ},position.x,position.z)<24);
  const named = [...nearbyCampus,...places.filter(place=>!nearbyCampus.some(item=>item.id===place.id))]
    .toSorted((a,b)=>where(a,position.x,position.z)-where(b,position.x,position.z));
  const dorm=byPlace.kusDorm;
  const nearest=named.find(site=>where(site,position.x,position.z)<=15);
  const featured=place===dorm.id||where(dorm,position.x,position.z)<15?dorm:
    goal&&goal[0]>15&&goal[0]<w-15&&goal[1]>15&&goal[1]<h-15?{...target,name:target.label}:nearest;
  const occupied = [{x:playerX-11,y:playerY-11,width:22,height:22}];
  if (goal) occupied.push({x:goal[0]-11,y:goal[1]-11,width:22,height:22});
  if(rentalPin)occupied.push({x:rentalPin[0]-13,y:rentalPin[1]-13,width:26,height:26});
  let iconCount=0;
  const nearbyTransit=(locked?[]:transitSites.filter(site=>shownTransit.includes(site.layer))).toSorted((a,b)=>
    where(a,position.x,position.z)-where(b,position.x,position.z));
  for(const item of nearbyTransit) {
    if(iconCount>=9)break;
    const [px,py]=onMap(item.mapX??item.x,item.mapZ??item.z);
    if(px<10||py<10||px>w-10||py>h-10||occupied.some(box=>px>box.x-7&&px<box.x+box.width+7&&py>box.y-7&&py<box.y+box.height+7))continue;
    const {fill,ink}=transitLayers[item.layer];
    rect(px-9,py-9,18,18,fill,5);
    context.save();context.translate(px-6.1,py-6.1);context.scale(.51,.51);
    context.strokeStyle=ink;context.lineWidth=2.3;context.lineCap='round';context.lineJoin='round';
    context.stroke(transitGlyphs[item.layer]);context.restore();
    occupied.push({x:px-9,y:py-9,width:18,height:18});
    iconCount++;
  }
  map.dataset.transportIcons=String(iconCount);
  context.font=`800 ${13*unit}px Malgun Gothic, sans-serif`;
  let drawn=0;
  if(portraitAudit)map.dataset.featuredName=featured?.name??featured?.short??'';
  if(featured) {
    const name=featured.name??featured.short;
    const wide=context.measureText(name).width+8*unit;
    const box={x:(w-wide)/2,y:h-textHeight-4,width:wide,height:textHeight};
    rect(box.x,box.y,wide,textHeight,'#fbf2e3',6);
    context.fillStyle='#253b34';context.fillText(name,w/2,box.y+textHeight*.54);
    occupied.push(box);drawn++;
  }
  for (const item of named) {
    if(item.id===featured?.id)continue;
    const [px,py]=onMap(item.x,item.z);
    if(px<4||px>w-4||py<4||py>h-4||occupied.some(box=>px>=box.x&&px<=box.x+box.width&&py>=box.y&&py<=box.y+box.height))continue;
    context.beginPath();context.arc(px,py,2.5,0,2*Math.PI);context.fillStyle='#637d70';context.fill();
  }
  map.dataset.labelCount=String(drawn);
  map.dataset.labelCssPx=(13*unit*map.clientWidth/w).toFixed(1);
  if (target) {
    const [tx,ty]=goal;
    rect(tx-9,ty-9,18,18,'#8c503d',5);
    context.fillStyle='#fff2d1';context.font='900 14px sans-serif';context.fillText(target.mark,tx,ty+1);
    const a=Math.atan2(ty-playerY,tx-playerX);
    context.save();context.translate(playerX,playerY);context.rotate(a);
    context.fillStyle='#4b7469';context.beginPath();context.moveTo(20,0);context.lineTo(11,-4);context.lineTo(11,4);context.closePath();context.fill();context.restore();
  }
  if(rentalPin) {
    const [x,z]=rentalPin;
    rect(x-12,z-12,24,24,'#fff6dc',8);
    rect(x-9.5,z-9.5,19,19,'#7a531d',6);
    context.save();context.translate(x-6.5,z-6.5);context.scale(.54,.54);
    context.strokeStyle='#fff2ce';context.lineWidth=2.65;context.lineCap='round';context.lineJoin='round';
    context.stroke(transitGlyphs.bike);context.restore();
  }
  context.beginPath();context.arc(playerX,playerY,6.2,0,Math.PI*2);context.fillStyle='#4f7b70';context.fill();context.strokeStyle='#fcf7ea';context.lineWidth=2.8;context.stroke();
}

function updateGuide() {
  if (routeLine) { street.remove(routeLine);routeLine.geometry.dispose();routeLine=null; }
  const map=mapState(true);
  syncFollowButton();
  const target=map.selected || map.target;
  arrowRoute=target?{path:map.path,start:map.routeStart,target,label:map.title??target.label}:null;
  targetLight.visible=!!target&&!target.settlement;
  if (target) targetLight.position.set(target.x,groundHeight(target.x,target.z)+.06,target.z);
  if (map.path.length&&!chapterOneLocked(game)) {
    const nodes=[map.routeStart,...map.path].map(p=>new T.Vector3(p.x,groundHeight(p.x,p.z)+.055,p.z));
    routeLine=new T.Line(new T.BufferGeometry().setFromPoints(nodes),routeMaterial);
    routeLine.renderOrder=4;routeLine.computeLineDistances();street.add(routeLine);
  }
  paintMap();
}

function updateWalkingGuide(moving,seconds) {
  const walking=game&&view!=='inside'&&!rideType()&&!panel&&!document.hidden;
  const route=arrowRoute;
  const guiding=safeTrip?.target&&view!=='inside'&&!panel;
  const markerInView=route?.target?.settlement&&!settlementPin.hidden;
  const arrows=drawGroundGuide(route?.path,route?.start,position,markerInView||!walking&&!guiding);
  if(portraitAudit)root.dataset.groundArrows=String(arrows);
  if(walking&&currentLesson(game)?.id==='map'&&arrows&&moving) {
    arrowLessonMeters+=seconds*walkSpeed;
    if(arrowLessonMeters>=5*osm.scale){arrowLessonMeters=0;tutorialMark('arrow-followed');}
  }
  const target=walking&&route?.target;
  if(safeTrip?.target)return;
  if(!target) {
    if(walking)walkHelp.update({key:null,moving:false});
    return;
  }
  const key=`${target.x.toFixed(2)},${target.z.toFixed(2)}`;
  const prompted=depthOf(game).guidancePrompts??[];
  const outcome=walkHelp.update({key,gap:where(target,position.x,position.z)/osm.scale,
    x:position.x/osm.scale,z:position.z/osm.scale,seconds,moving,alreadyAsked:prompted.includes(key)});
  if(outcome.lost&&chapterOneLocked(game))friendTest?.chapterOneLost();
  if(outcome.offer) {
    game=depthPatch(game,{guidancePrompts:[...prompted,key]});save();
    setPanel({kind:'guidance-help',target,resume:safeTrip,label:target.label??route.label});
  }
}

function button(text, action, value='') { return `<button type="button" class="primary" data-chapter="${action}" data-value="${esc(value)}">${esc(text)}</button>`; }

function statusLine() {
  if(safeTrip?.replanning)return '현재 위치에서 길을 다시 찾는 중';
  if(safeTrip?.waiting)return '횡단 대기';
  if(safeTrip)return safeTrip.manual?'길 따라 가는 중':`길 따라 가는 중 · ${safeTrip.speed}배속`;
  if (pendingMount) return '킥보드를 차도 가장자리로 옮기는 중';
  const ride=game?.mobility.ride;
  if (ride?.type==='bus') return `${busStops.find(stop=>stop.id===ride.to).label} · ${busYielding?'보행자 먼저':'가는 중'}${busExitTarget?' · 하차 후 안내':''}`;
  if (ride?.type==='bike') return bikePushing?'어울링 · 내려서 끌기':'어울링 · 주행 중';
  if (ride?.type==='scooter') return ride.helmet ? '킥보드 · 헬멧 착용' : '킥보드 · 안전 확인 필요';
  const [parked]=view==='inside'?[]:nearParked();
  if(parked)return rentalLabels[parked[0]]+' · 잠김 · 대여 중';
  return `걸은 거리 ${Math.floor(meters)}m`;
}

function measureThought() {
  thoughtTop=thoughtBox.getBoundingClientRect().top-root.getBoundingClientRect().top;
}

function setThoughtDetails(open) {
  thoughtGoal.hidden=!open;
  if(thoughtOpen)measureThought();
}

function syncThought(now,moving=isMoving) {
  const open=thoughtTimer.tick(now,{moving,obscured:!!panel||!!impact||!!game?.chapterThree||exitTransition.active||document.hidden||rideType()==='bus'});
  if(open===thoughtOpen)return;
  thoughtOpen=open;
  thoughtBox.toggleAttribute('data-open',open);
  thoughtLine.hidden=!open;thoughtGo.hidden=!open;
  thoughtToggle.setAttribute('aria-expanded',String(open));
  thoughtToggle.setAttribute('aria-label',open?'속마음과 목표':'속마음 펼치기');
  setThoughtDetails(false);
  if(!open)thoughtTop=Infinity;
}

function syncMovementHud() {
  const readout=$('#movement-hud');
  readout.hidden=!showMovementHud||!game||view==='inside'||!!game.chapterThree;
  if(!readout.hidden) {
    const label=$('#mode').textContent+' · '+statusLine();
    if(readout.textContent!==label)readout.textContent=label;
  }
}

function routeButton(active) {
  const follow=$('#follow-route');
  const label=active?'안내 그만':'길 따라 가기';
  follow.querySelector('span').textContent=label;
  follow.setAttribute('aria-pressed',String(active));
}

function locationTitle() {
  const chosen=game?.personal.housing??sheet.querySelector('#identity select[name=housing]')?.value;
  const homeTitle={'월세':'서창리 원룸','기숙사':'호연학사','본가·통학':'본가 통학'}[chosen]??'서창리 원룸';
  if(!game)return homeTitle;
  if(panel?.seoulArea)return thirdNames[panel.seoulArea];
  if(settlementInContract())return '해든빌 203호';
  if(roomOpen)return roomLabel(game.personal);
  if(view==='inside')return place==='office'?'행정복지센터':place==='cornerShop'&&isSecondV2(game)?storeName:byPlace[place].title;
  const phase=settlementOf(game)?.phase;
  const start=approaches[housingKind(game.personal)==='commute'?'station':'home'];
  if(phase==='walk-yuri'&&where(start,position.x,position.z)<10)return homeTitle;
  return districtOf(position.x,position.z);
}

function hud() {
  if(!game)feedback.update(null);
  else if($('#status-rail').hidden)feedback.update(game,{quiet:true});
  const indoor=view==='inside', locked=chapterOneLocked(game), quest=game&&worldObjective(undefined,true), door=nearbyDoor(), near=closeTarget();
  $('#next-chapter-ready').hidden=!freeChapter(game);
  renderedGoal=quest;
  const lesson=game&&currentLesson(game);
  const housingFirst=firstHousingQuest(game), housingReady=game?.story.charged&&!lesson?housingFirst:null;
  const scooterRiding=!indoor&&rideType()==='scooter';
  const rental=!indoor&&rideType()==='bike'&&nearestRentalSite('bike',position);
  const dismount=$('#dismount'),dismountLabel=scooterRiding?'킥보드 내리기 · 즉시 반납':'내리기';
  dismount.hidden=!scooterRiding&&(!rental||rental.near);
  dismount.setAttribute('aria-label',dismountLabel);dismount.title=dismountLabel;
  $('#mode').hidden=!!rental||scooterRiding;
  $('#rental-guide').hidden=!rental;
  root.dataset.view=view;root.dataset.place=place||'street';root.dataset.quest=quest?.q.id||'';
  root.dataset.transport=rideType()||'walk';
  root.dataset.chapter=game?.chapterThree?'3':game?.chapterTwo?'2':'1';
  root.dataset.chapterPhase=game?.chapterTwo?.phase??'';
  root.dataset.room=String(roomOpen);
  root.toggleAttribute('data-chapter-one-locked',locked);
  $('#district').textContent=roomOpen&&housingPlace(game.personal)==='kusDorm'?'2인실 · 룸메이트 유리':'세종 · 조치원';
  $('#place').textContent=locationTitle();
  $('#look').hidden=indoor&&!roomOpen;$('#look').setAttribute('aria-pressed',String(roomOpen?!roomThird:view==='shoulder'));
  const lookLabel=roomOpen?(roomThird?'가까이 보기':'방 전체 보기'):view==='shoulder'?'위에서 보기':'둘러보기';
  $('#look').setAttribute('aria-label',lookLabel);
  $('#phone').hidden=!game?.story.charged;
  $('#friend-shortcut').hidden=!friendTest||!game||game.story.charged;
  $('.mini').hidden=indoor||!!lesson&&['desk','phone','door'].includes(lesson.id);
  $('#map-button').hidden=locked||indoor;
  $('#quest-log').hidden=!game||!(available(game,'side')||['log','map'].includes(lesson?.id));
  $('#exit').hidden=!indoor||roomOpen;joystick.hidden=indoor&&!roomOpen||rideType()==='bus';
  const followSpeed=$('#follow-speed');
  syncFollowButton(quest);
  routeButton(!!safeTrip&&!safeTrip.manual);
  followSpeed.hidden=indoor||!safeTrip||safeTrip.manual;
  followSpeed.setAttribute('aria-pressed',String(safeTrip?.speed===2));
  const run=$('#run');
  run.hidden=locked||!showMovementHud||indoor||!!rideType()||!game||!available(game,'travel');
  run.setAttribute('aria-pressed',String(running));
  run.title=running?'걷기':'달리기';run.setAttribute('aria-label',run.title);
  $('#mode').textContent=indoor?(roomOpen?(roomThird?'방 3인칭':'가까운 시점'):'1인칭'):rideType()==='bus'?'버스 탑승 중':view==='shoulder'?'어깨 너머':'위에서 보기';
  $('#hint').hidden=indoor;
  if (!indoor) $('#hint').textContent=statusLine();
  syncMovementHud();
  const settlement=settlementOf(game);
  settlementClock.hidden=!settlementActive(game)||rebuttalLayout(settlement)||['black','lock','original-future'].includes(settlement?.phase)||
    !!(settlement?.failureReason&&settlement.failureReason!=='late');
  root.dataset.settlementPhase=settlement?.phase??'';
  settlementClock.firstElementChild.textContent=settlement?.late?'계약 시각 지남':settlement?.late===false?'제시간에 도착':contractCountdown;
  root.toggleAttribute('data-settlement',settlementActive(game));
  if(settlementActive(game)) {
    thoughtBox.hidden=true;
    markerLayer.replaceChildren();markerControls.clear();previousMarker='';
    $('#actions').innerHTML=settlementWalking(game)?indoor?button('방 나가기','settlement-leave'):
      settlementOf(game).phase!=='walk-mentor'&&settlementNear()?button(settlementTalkLabel(),'settlement-arrive'):'':'';
    settlementHint.hidden=!settlementWalking(game)||!!panel||settlementNear();
    settlementHint.textContent=indoor?'문을 눌러 밖으로 나가요.':settlementGoal()?.hint??'';
    $('#exit').hidden=true;
    $('#follow-speed').hidden=true;
    paintCoach();return;
  }
  settlementPin.hidden=true;settlementHint.hidden=true;
  thoughtBox.hidden=!game||!!game.chapterThree;
  const diaryGoal=game&&diaryEnabled(game)&&!diaryOf(game).playing&&recommendedDiary(game);
  if(game) {
    const sealed=diaryGoal&&!diaryPage(game,diaryGoal.id).open;
    const [line,goal]=checkoutDue(game)?[thoughts.checkout,'기숙사 퇴사와 짐 보관']:
      game.housingStory.leasePending?[thoughts.q1,'전입신고와 확정일자']:
      rentalOptionDue(game)?[thoughts.move,'통학 중간 점검']:
      housingReady?[thoughts[housingReady],firstHousingTitle[housingReady]]:
      !game.story.charged?[thoughts.charger,'충전기 찾기']:
      lesson?[thoughts[lesson.id]??thoughts.next,lesson.name]:
      sealed?[thoughts.diary,'미래 일기에서 다음 기록 복구']:
      diaryGoal?[thoughts.next,diaryGoal.quest]:
      quest?[thoughts[quest.q.id]??thoughts.next,quest.q.title]:
      [thoughts.done,game.chapterTwo?'2장 · 종강':'1장 클리어'];
    if(thoughtGoal.textContent!==goal) {
      setThoughtDetails(false);thoughtGoal.textContent=goal;thoughtLine.textContent=line;
    }
    thoughtTimer.goal(line+'|'+goal+'|'+(diaryGoal?diaryStage(game,diaryGoal.id):quest?.target??''));
  } else thoughtTimer.goal('');
  $('#actions').innerHTML=near ? button(near.point.type==='npc'?`${npcName(near.target)}${near.target==='landlord'?'에게 말 걸기':''}`:`${near.point.name} 보기`,'target',near.target)
    : door ? button(`${door.title} 들어가기`,'enter',door.id) :
      settlementFree(game)&&place===studentHall(game.personal)?button('자유 퀘스트 게시판','settlement-board'):'';
  if (!indoor) {
    const rack=nearbyRental('scooter'),stop=nearSite(busStops),bike=nearbyRental('bike');
    if (pendingMount) $('#actions').innerHTML=button('대여 취소','cancel-mount');
    else if(rental||scooterRiding) {
      $('#actions').innerHTML=rental?.near?button('반납하기','rental-stop'):'';
      if(rideType()==='scooter'&&!safeTrip&&crossingOffer.length)
        $('#actions').insertAdjacentHTML('beforeend',button('내려서 건너기','push-crossing'));
    }
    else if (rideType()==='bus') $('#actions').innerHTML='';
    else {
      if(housingReady==='commute'&&where(byPlace.station,position.x,position.z)<4)$('#actions').insertAdjacentHTML('afterbegin',button('통학 교통비 확인','housing-first'));
      if(rentalOptionDue(game))$('#actions').insertAdjacentHTML('beforeend',button('그냥 자취할까?','housing-move'));
      if(lastTrainDue(game))$('#actions').insertAdjacentHTML('beforeend',button('늦게 끝난 날','housing-late'));
      if(game&&housingKind(game.personal)==='rent'&&where(destinationFor('neighbor'),position.x,position.z)<2.1)
        $('#actions').insertAdjacentHTML('beforeend',button('옆방 사람과 인사','housing-neighbor'));
      if(game&&available(game,'side')&&closeTarget('rent')) {
        const label=game.status.rent==='accepted'?'월세 지원 물어보기':'월세 이야기 듣기';
        $('#actions').insertAdjacentHTML('beforeend',button(label,'rent-quest'));
      }
      if(!locked) {
        if (bike&&available(game,'travel')&&!game.mobility.parked?.bike) $('#actions').insertAdjacentHTML('afterbegin',button('어울링 빌리기','bike-rental',bike.id));
        if (stop&&available(game,'travel')) $('#actions').insertAdjacentHTML('afterbegin',button('버스 타기','bus-stop',stop.id));
        if (rack&&available(game,'travel')&&!game.mobility.parked?.scooter) $('#actions').insertAdjacentHTML('afterbegin',button('킥보드 빌리기','rent-scooter',rack.id));
        for(const [type] of nearParked())$('#actions').insertAdjacentHTML('afterbegin',button(rentalLabels[type]+' 다시 타기','rental-resume',type));
      }
      const street=game?.chapterTwo?.street.pending;
      if(street)$('#actions').insertAdjacentHTML('afterbegin',button(streetTitle(street),'c2-street'));
      if(game&&available(game,'side'))for(const [id,entry] of Object.entries(hiddenQuests)) {
        const d=depthOf(game);
        if(!d.hidden.includes(id)&&entry.condition(d)&&where(byPlace[entry.point],position.x,position.z)<2.4) {
          $('#actions').insertAdjacentHTML('beforeend',button(id==='shop'?'떨어진 영수증':'정류장에 남은 우산','depth-hidden',id));
        }
      }
      if (game?.status.q4==='accepted'&&!game.story.departmentAsked&&game.personal.department==='모름'&&Math.hypot(byPlace.faculty.doorX-position.x,byPlace.faculty.doorZ-position.z)<3.5) {
        $('#actions').insertAdjacentHTML('beforeend',button('내 단과대 확인','department'));
      }
    }
  }
  if (indoor&&game&&place===housingPlace(game.personal)&&!roomOpen) {
    if(place!=='home'||available(game,'room')||!game.story.charged||diaryEnabled(game))
      $('#actions').insertAdjacentHTML('beforeend',button('내 방에 들어가기','depth-room'));
    if(available(game,'room'))$('#actions').insertAdjacentHTML('beforeend',button('방 기록','room'));
  }
  if(!indoor&&game?.story.openingSeen&&!rideType()&&roomAt(game.personal)!=='home'&&where(byPlace[roomAt(game.personal)],position.x,position.z)<2.8) {
    $('#actions').insertAdjacentHTML('afterbegin',button('내 방에 들어가기','depth-room'));
  }
  if(roomOpen) {
    const near=closestRoomSpot();
    const action=!game.story.charged&&near==='desk'?['충전기 꽂기','depth-plug']:null;
    $('#actions').innerHTML=(action?button(...action):'')+(available(game,'room')?button('방 꾸미기','depth-decor'):'');
    if(housingKind(game.personal)==='dorm'&&game.story.charged)$('#actions').insertAdjacentHTML('beforeend',
      button(housingReady?'유리와 생활관 안내 읽기':'룸메이트 유리와 대화',housingReady?'housing-first':'housing-roommate'));
  }
  if (indoor&&place===studentHall(game?.personal)) {
    $('#actions').insertAdjacentHTML('beforeend',(diaryEnabled(game)?'':button('국가장학금 공지','scholarship'))+button('캠퍼스 게시판','campus-board'));
  }
  if(game&&indoor&&place===professorPlace(game.personal)&&canSocialize(game))$('#actions').insertAdjacentHTML('beforeend',button('학과 학회 모임','campus-society'));
  if(game&&indoor&&place==='cafe'&&canSocialize(game))$('#actions').insertAdjacentHTML('beforeend',button('유리의 과팅 초대','campus-dating'));
  if(game&&indoor&&['hongik-I','hall'].includes(place)&&game.chapterTwo?.chapter3)$('#actions').insertAdjacentHTML('beforeend',button('축제 부스','campus-festival'));
  if(game&&indoor&&place==='hongik-E'&&depthOf(game).time>=3&&!campusLife(game).viewed)$('#actions').insertAdjacentHTML('beforeend',button('밤 전망 보기','campus-overlook'));
  if(hasLocalRumor())
    $('#actions').insertAdjacentHTML('beforeend',button('유리에게 소문 묻기','depth-talk'));
  if(indoor&&game?.chapterTwo&&place===points.career.place)$('#actions').insertAdjacentHTML('beforeend',button('경력개발센터 직원에게 말 걸기','c2-career'));
  if (game&&!diaryEnabled(game)&&indoor&&place==='office'&&['accepted','completed'].includes(game.status.q1)&&!game.story.deposit) {
    $('#actions').insertAdjacentHTML('beforeend',button('내 방 계약','deposit'));
  }
  if (game&&!diaryEnabled(game)&&!indoor&&!rideType()&&game.status.q1!=='found'&&!game.story.deposit&&where(destinationFor('yuri'),position.x,position.z)<2.1) {
    $('#actions').insertAdjacentHTML('beforeend',button('내 방 계약','deposit'));
  }
  const [leadKind,leadId,leadStep]=guide.split(':');
  const rumor=localDiaryRumor();
  const clue=leadKind==='diary'&&leadStep!=='rumor'&&nearDiaryScene(leadId,leadStep)?[leadId,leadStep]:rumor&&[rumor,'rumor'];
  if(clue) {
    const actor=clue[1]==='rumor'&&locked?diaryScenes[clue[0]].rumor[0]:null;
    $('#actions').insertAdjacentHTML('afterbegin',button(actor?`${npcName(actor)}에게 말 걸기`:diaryActionName(clue[1]),'diary-scene',clue.join(':')));
  }
  if(leadKind==='lens'&&nearDiaryLens(leadId))$('#actions').insertAdjacentHTML('afterbegin',button('미래 렌즈 열기','diary-lens',leadId));
  const situational=[...$('#actions').querySelectorAll('button')];
  const mainAction=situational.find(action=>action.dataset.chapter==='housing-first')??
    situational.find(action=>['target','enter','diary-scene'].includes(action.dataset.chapter))??situational[0];
  if(mainAction) {
    mainAction.parentElement.prepend(mainAction);
    mainAction.classList.add('situation-main');
    for(const action of situational)if(action!==mainAction)action.hidden=true;
    if(situational.length>1)$('#actions').insertAdjacentHTML('beforeend',
      '<button type="button" class="control icon-control" data-chapter="near-actions" aria-label="주변 행동 더 보기" title="주변 행동 더 보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01m7 0h.01m7 0h.01" stroke-width="3"/></svg></button>');
  }
  const routeMark=!roomOpen&&quest?.point && (indoor ? quest.point.place===place : ['street','stop'].includes(quest.point.place));
  const markerKey=routeMark ? `${quest.q.id}/${quest.target}/${quest.mark}` : '';
  if (markerKey!==previousMarker) {
    markerLayer.replaceChildren();markerControls.clear();previousMarker=markerKey;
    if (routeMark) {
      const action=document.createElement('button');
      action.type='button'; action.className=`quest-pin ${quest.mark==='?'?'question':''} ${['rent','q2','q3','q5'].includes(quest.q.id)?'side-pin':''}`;
      action.dataset.chapter=quest.q.id==='rent'?'rent-quest':'target';action.dataset.value=quest.target;action.dataset.anchor=quest.point.type;
      action.setAttribute('aria-label',`${quest.point.name} ${quest.mark==='?'?'완료':'퀘스트'}`);action.textContent=quest.mark;
      markerLayer.append(action);markerControls.set(quest.target,action);
    }
  }
  paintCoach();
}

function syncSoundControls() {
  const settings=audio.settings();
  soundToggle.setAttribute('aria-pressed',String(settings.enabled));
  const toggle=sheet.querySelector('[data-action="sound-toggle"]');
  if(toggle) {
    toggle.setAttribute('aria-pressed',String(settings.enabled));
    toggle.querySelector('span').textContent=settings.enabled?'켜짐':'꺼짐';
  }
  for(const input of sheet.querySelectorAll('[data-sound-volume]')) {
    const value=`${settings[input.dataset.soundVolume]}%`;
    input.setAttribute('aria-valuetext',value);
    input.parentElement.querySelector('output').textContent=value;
  }
}

function setBusTrip(ride) {
  busExitTarget=ride.onward?transitSite(ride.onward)??null:null;
  busTrip=routeMeasure(busRoute(ride.from,ride.to).map(p=>[p.x,p.z]));
  busYielding=false;
  if (!busTrip.length) {game=alightBus(game,false);busTrip=null;return;}
  busTrip.gates=crossingGates(busTrip,0,at=>rightLane(at,.44,1,.57));
  const itinerary=busItinerary(ride.from,ride.to);
  let distance=0;
  busTrip.stops=itinerary.slice(1).map((stop,index)=>{
    distance+=routeMeasure(busRoute(itinerary[index],stop).map(p=>[p.x,p.z])).length;
    return index===itinerary.length-2?busTrip.length:distance;
  });
  busTrip.presentation=ridePresentation('local',{skip:alwaysSkipRides,progress:Math.min(1,ride.distance/busTrip.length)});
}

function busStopsLeft() {
  const distance=game.mobility.ride.distance;
  return Math.max(1,busTrip.stops.filter(stop=>stop>distance).length);
}

function showBusWindow() {
  if(!busTrip)return;
  const label=busStops.find(stop=>stop.id===game.mobility.ride.to).label;
  setPanel({kind:'bus-window',label,ride:busTrip.presentation.frame(),stops:busStopsLeft(),mandatory:true});
  angleSnap=true;
}

function paintRide(frame,stops) {
  paintRideControls(sheet,frame,stops);
  rideVeil.style.opacity=reduced.matches?Number(frame.finished):frame.fade;
}

function revealRideArrival() {
  rideVeil.style.opacity=0;
  if(!reduced.matches)rideVeil.animate([{opacity:1},{opacity:0}],{duration:220});
}

function openScooter(id) {
  if(chapterOneLocked(game))return;
  const m=game.mobility;
  if(m.parked?.scooter)return;
  const needsAnswer=game.personal.license==='모름'&&!m.licenseAsked;
  setPanel({kind:needsAnswer?'pm-license':'scooter',id});
}

function startScooter(helmet) {
  if(chapterOneLocked(game))return;
  if (nearbyRental('scooter')?.id!==panel.id) return;
  const launch=scooterLaunch(position.x,position.z);
  if (!launch) {mountScooter(helmet);return;}
  if (where(launch,position.x,position.z)>.11) {
    const path=walkingRoute(position,launch);
    if (!path.length) {mountScooter(helmet);return;}
    setPanel(null);pendingMount={helmet};walkPath=path;hud();
    return;
  }
  mountScooter(helmet);
}

function mountScooter(helmet) {
  const next=hireScooter(game,helmet);
  if (next===game) return;
  pendingMount=null;
  game=next;running=false;save();setPanel(null);hud();updateGuide();
}

function startBus(to) {
  if(chapterOneLocked(game))return;
  const from=panel.id;
  if (nearSite(busStops)?.id!==from||!busRoute(from,to).length) return;
  waitForBus(from,to,()=>{if(!boardLocalBus(from,to))setPanel({kind:'bus-stop',id:from});},false);
}

function boardLocalBus(from,to,target) {
  const next=boardBus(game,from,to);
  if(next===game)return false;
  game=next;running=false;
  if(target) {
    if(roomOpen)leave();
    if(view==='inside')leave();
    const stop=busStops.find(item=>item.id===to);
    if(where(target,stop.x,stop.z)>1.8)game.mobility.ride.onward=target.key;
    guide='';priorNear='';walkPath=[];
  } else if(game.personal.housing.startsWith('본가')&&depthOf(game).time>=3) {
    game=depthPatch(game,{energy:Math.max(0,depthOf(game).energy-7)});
  }
  setBusTrip(game.mobility.ride);
  save();hud();showBusWindow();
  return true;
}

function waitForBus(from,to,arrival,quick) {
  const itinerary=busItinerary(from,to);
  const matching=gameBusLines.filter(line=>itinerary.some(id=>id!=='station'&&line.stops.includes(id)));
  const route=matching.map(line=>line.name).join(' · ');
  setPanel({kind:'bus-wait',route,label:busStops.find(stop=>stop.id===to).label,quick,back:panel});
  openingTimer=setTimeout(arrival,2400);
}

async function startQuickTravel(mode) {
  if(chapterOneLocked(game)&&mode!=='walk')return;
  if(panel?.kind!=='transport-pick'||!['bus','bike','walk'].includes(mode))return;
  const target=transitSite(panel.id);
  if(!target||target.layer==='scooter'&&mode!=='walk')return;
  const plan=ridePlan(game,target,position,mode);
  if(plan.missing)return;
  if(mode==='walk') {
    const origin=view==='inside'?approaches[place]??position:position;
    const current=panel;
    const walking=await guidancePlan(origin,target).catch(()=>null);
    if(panel!==current)return;
    if(!walking){setPanel({kind:'depth-note',title:'길 따라 가기',line:'길을 불러오지 못했어요. 다시 눌러 주세요.',back:current});return;}
    if(walking.complete)game=spendQuickRide(game,plan,mode);
    setPanel(null);
    if(roomOpen)leave();
    if(view==='inside') {leave();setWalkPosition(origin.x,origin.z);}
    guide=target.key;save();startSafeTrip(target,walking);
    return;
  }
  const arrive=()=>{
    const next=spendQuickRide(game,plan,mode);
    if(next===game)return;
    game=next;setPanel(null);
    if(roomOpen)leave();
    if(view==='inside')leave();
    running=false;guide='';priorNear='';walkPath=[];
    setWalkPosition(plan.to.x,plan.to.z);
    if(where(target,position.x,position.z)>1.8)startSafeTrip(target);
    angleSnap=true;save();hud();updateGuide();
    showStreetNotice((mode==='bus'?'버스 하차':mode==='bike'?'어울링 반납':'도보 이동')+' · '+plan.to.label,'story',2300);
    if(game.chapterTwo?.phase==='commute')chapterFlow.tick(11,{moving:true,mode,road:false,safe:true,nearPatrol:false});
  };
  if(mode==='bus')waitForBus(plan.from.id,plan.to.id,()=>{
    if(!boardLocalBus(plan.from.id,plan.to.id,target))arrive();
  },true);
  else arrive();
}

function openTransitCard(id) {
  if(!Object.hasOwn(transportCards,id))return;
  game=addCard(game,id);save();setPanel({kind:'card',id,back:panel});
}

function toggleRun() {
  if(!game||chapterOneLocked(game)||view==='inside'||rideType())return;
  if(!running&&depthOf(game).energy<1){showStreetNotice('잠깐 쉬고 달려요.','story',1800);return;}
  running=!running;hud();
}

function rentBicycle(id) {
  if(chapterOneLocked(game)||panel?.kind!=='bike-rental'||nearbyRental('bike')?.id!==id)return;
  const next=beginBike(game,id);
  if(next===game)return;
  game=addCard(next,'eoulling');running=false;bikePushing=true;priorNear='';
  save();setPanel(null);hud();updateGuide();
  if(guidanceConnection?.mode==='bike'&&guidanceConnection.from.id===id) {
    guide='bike:'+guidanceConnection.to.id;
    startSafeTrip(guidanceConnection.to);
  }
}

function requestRentalStop() {
  if(view==='inside'||impact)return;
  if(rideType()==='scooter') {
    returnCurrentScooter();
    return;
  }
  const dock=rideType()==='bike'&&nearestRentalSite('bike',position);
  if(dock)setPanel({kind:'rental-stop',site:dock.near?dock.site:null});
}

function returnCurrentScooter() {
  if(rideType()!=='scooter')return;
  const previousExp=game.exp;
  game=returnRental(game);
  stopSafeTrip();walkPath=[];scooterPushing=false;priorNear='';
  save({quietFeedback:true});hud();updateGuide();
  const gained=game.exp-previousExp;
  const reward=gained?` · 안전 주행 EXP +${gained}`:'';
  feedback.announce('킥보드 반납 완료','scooter',{hint:`추가 요금 없음${reward}`});
}

function confirmRentalStop(action) {
  if(panel?.kind!=='rental-stop'||rideType()!=='bike')return;
  const {site}=panel;
  if(action!==(site?'rental-return':'rental-park'))return;
  const next=site?returnRental(game,site.id,position):parkRental(game,position,player.root.rotation.y);
  if(next===game)return;
  game=next;
  if(!site) {
    const angle=player.root.rotation.y;
    const dx=Math.cos(angle)*.61,dz=-Math.sin(angle)*.61;
    for(const sign of [1,-1]) {
      const step=terrainStep(position.x,position.z,dx*sign,dz*sign);
      if(step.blocked||streetAt(step.x,step.z).carriageway)continue;
      position.set(step.x,groundHeight(step.x,step.z),step.z);break;
    }
  }
  stopSafeTrip();walkPath=[];bikePushing=false;scooterPushing=false;priorNear='';
  setPanel(null);save();hud();updateGuide();
  if(site) {
    showStreetNotice('어울링 반납 완료','story');
    finishGuidanceConnection('bike',site.id);
  }
}

function remountRental(type) {
  if(view==='inside')return;
  const next=resumeRental(game,type,position);
  if(next===game)return;
  const parked=game.mobility.parked[type];
  game=next;stopSafeTrip();walkPath=[];running=false;priorNear='';
  setWalkPosition(parked.x,parked.z);player.root.rotation.y=parked.yaw;
  save();hud();updateGuide();
}

function advanceBus(time,occupied) {
  const ride=game.mobility.ride;
  if (!busTrip||panel?.kind!=='bus-window'||document.hidden) return;
  const frame=busTrip.presentation.tick(time);
  if (!frame.finished) {
    const desired=Math.max(ride.distance,frame.progress*busTrip.length);
    ride.distance=yieldDistance(ride.distance,desired,busTrip.gates,occupied,1.92);
    busYielding=desired-ride.distance>.002;
  }
  const at=followRoute(busTrip,ride.distance);
  const {x,z}=rightLane(at,.44,1,.57)??at;
  const facing=Math.atan2(at.dx,at.dz);
  position.set(x,groundHeight(x,z),z);
  mobilityProps.bus.position.copy(position);
  mobilityProps.bus.rotation.y=facing;
  paintRide(frame,busStopsLeft());
  if(frame.finished)finishBusRide();
}

function finishBusRide() {
  const stop=busStops.find(item=>item.id===game.mobility.ride.to);
  position.set(stop.x,groundHeight(stop.x,stop.z),stop.z);
  const storyEvent=chapterFlow.traffic();
  revealRideArrival();
  if(storyEvent)return;
  game=alightBus(game);busTrip=null;busYielding=false;
  setPanel(null);
  angleSnap=true;priorNear='';
  const next=busExitTarget;
  busExitTarget=null;
  save();hud();updateGuide();
  showStreetNotice('버스에서 내렸어요 · '+stop.label,'story',2400);
  if(next) {guidanceConnection=null;startSafeTrip(next);}
  else finishGuidanceConnection('bus',stop.id);
}

function placeMarkers() {
  const overview=view==='overhead'&&zoom<=.51;
  for (const [id, el] of markerControls) {
    const point=points[id], model=avatars.get(id);
    if(point.type==='npc'&&!model){el.hidden=true;continue;}
    if (point.type==='npc') projected.copy(model.root.position).addScaledVector(T.Object3D.DEFAULT_UP,(model.root.userData.actorHeight??1.88)*model.root.scale.y+.16);
    else projected.set(...point.at);
    projected.project(camera);
    el.hidden=projected.z< -1 || projected.z>1 || Math.abs(projected.x)>.97 || Math.abs(projected.y)>.97;
    if (!el.hidden) {el.style.left=`${(projected.x+1)*width/2}px`;el.style.top=`${(1-projected.y)*height/2}px`;}
  }
  const goal=view==='inside'?null:renderedGoal;
  const department=goal?.q.id==='q4'&&!goal.point?byPlace[professorPlace(game.personal)]:null;
  const target=overview?(goal?.point?destinationFor(goal.target):department?{x:department.doorX,z:department.doorZ}:null):null;
  zoomDestination.hidden=!target;
  const used=[];
  if(target) {
    projected.set(target.x,groundHeight(target.x,target.z)+1.48,target.z).project(camera);
    let {x,y}=projected;
    const offscreen=Math.abs(x)>.81||y>.61||y<-.63||projected.z>1;
    if(projected.z>1){x=-x;y=-y;}
    const mark=goal.mark??'!';
    const direction=offscreen?(Math.abs(x)>Math.abs(y)?x<0?'‹ ':'› ':y>0?'↑ ':'↓ '):'';
    const label=department?.title??(goal.point.place==='street'?goal.point.name:byPlace[goal.point.place]?.title??goal.point.name);
    const key=mark+' '+direction+label;
    if(zoomDestination.dataset.label!==key) {
      zoomDestination.dataset.label=key;
      zoomDestination.innerHTML=`<b>${esc(mark)}</b> ${esc(direction+label)}`;
    }
    const pinX=(T.MathUtils.clamp(x,-.59,.59)+1)*width/2;
    const pinY=T.MathUtils.clamp((1-y)*height/2,220,height-160);
    zoomDestination.style.left=`${pinX}px`;zoomDestination.style.top=`${pinY}px`;
    used.push({x:pinX,y:pinY,w:Math.min(164,43+label.length*12)});
  }
  const goalBuilding=department?.id??goal?.point?.place;
  if(labelOrderGoal!==goalBuilding||where(labelOrderAt,position.x,position.z)>.8) {
    labelOrderAt={x:position.x,z:position.z};labelOrderGoal=goalBuilding;
    labelOrder=labelSites.toSorted((a,b)=>Number(b.id===goalBuilding)-Number(a.id===goalBuilding)||
      where(a,position.x,position.z)-where(b,position.x,position.z));
  }
  let named=!!target;
  for(const building of labelOrder) {
    const label=campusLabels.get(building.id);
    const distance=Math.min(where(building,position.x,position.z),Math.hypot(building.doorX-position.x,building.doorZ-position.z));
    label.hidden=view==='inside'||(target&&building.id===goalBuilding)||distance>(overview?38:25);
    if(label.hidden)continue;
    projected.set(building.x,(building.height??2)+.70,building.z).project(camera);
    let anchor=projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<.81&&Math.abs(projected.y)<1.2
      ? {x:projected.x,y:projected.y} : null;
    if(!anchor&&building.outline) {
      for(const [index,[x,z]] of building.outline.entries()) {
        const [nx,nz]=building.outline[(index+1)%building.outline.length];
        projected.set((x+nx)/2,building.height*.88,(z+nz)/2).project(camera);
        if(projected.z< -1||projected.z>1||Math.abs(projected.x)>.94||Math.abs(projected.y)>1.16)continue;
        if(!anchor||Math.abs(projected.x)<Math.abs(anchor.x))anchor={x:projected.x,y:projected.y};
      }
    }
    if(overview&&!anchor) {
      const {doorX,doorZ}=building;
      projected.set(doorX,groundHeight(doorX,doorZ)+1.8,doorZ).project(camera);
      if(Math.abs(projected.x)<.78&&Math.abs(projected.y)<.85&&Math.abs(projected.z)<=1)anchor={x:projected.x,y:projected.y};
    }
    label.hidden=!anchor;
    if(anchor){
      const showName=!named&&(building.id===goalBuilding||distance<=12);
      label.classList.toggle('building-dot',!showName);
      if(showName)named=true;
      const x=(T.MathUtils.clamp(anchor.x,-.69,.69)+1)*width/2;
      let y=(1-T.MathUtils.clamp(anchor.y,-.69,.59))*height/2;
      const w=showName?Math.min(152,18+label.textContent.length*11):9;
      if(overview) {
        y=Math.max(y,211);
        const clear=at=>used.every(other=>Math.abs(other.y-at)>=32||Math.abs(other.x-x)>=(other.w+w)*.51);
        const slot=[y,y+28,y-28,y+53].find(at=>at>210&&at<height-107&&clear(at));
        if(slot===undefined){label.hidden=true;continue;}
        y=slot;used.push({x,y,w});
      }
      label.style.left=`${x}px`;
      label.style.top=`${y}px`;
    }
  }
}

const paperReopen=$('#paper-reopen');
let alleyRoom=null;
function hideTownActors() {
  const models=[...avatars.values(),...ambient.map(person=>person.model),...policeModels?.values()??[],
    player,mentor,taeoWalking,busGrandma];
  const objects=[playerRim,playerShadow,rideRig,coachArrow,guideCrossing,targetLight,routeLine,
    ...models.map(model=>model?.root)].filter(object=>object?.visible);
  for(const object of objects)object.visible=false;
  const restoreMobility=mobilityProps.hide();
  return ()=>{
    for(const object of objects)object.visible=true;
    restoreMobility();
  };
}
const alley=smallAlleyController({sheet,settings:()=>alleyStick,
  changePanel:setPanel,haltMotion:()=>reduced.matches,world:compactOsmArt?street:null,hideTownActors,
  usePlaceList:()=>!renderer,claimWalkHint:()=>!alley.active?.onWalk&&claimAlleyWalkHint(),
  inspectOcclusion:testMode?({cut,faded,drawn,outlined,avatar})=>{
    root.dataset.alleyCutaway=String(cut);
    root.dataset.alleyFaded=String(faded);
    root.dataset.alleyBuildings=String(drawn);
    root.dataset.alleyOutlined=String(outlined);
    root.dataset.alleyAvatarCenter=[avatar.x,avatar.y].join(',');
  }:undefined});
const isAlleyPanel=panel=>panel?.kind==='episode-alley';
const rentAlleyDoor={investigate:'cafe',brief:'center',work:'cafe',missed:'villa'};

function selectAlleyEpisode(episode) {
  if(selectedAlleyEpisode===episode)return;
  selectedAlleyEpisode=episode;
  parkedStoryPhone=null;alleyRoom=null;
  try {safeStorage()?.setItem(alleyEpisodeKey,episode);} catch { /* Use the selected episode for this session. */ }
}

function episodeAlleyArea() {
  if(!game||!smallMapEnabled)return null;
  if(selectedAlleyEpisode==='health'&&game.health)return {episode:'health',chapter:1,stage:game.health.phase};
  if(!useHousingAlley())return null;
  if(game.housingChapterTwo)return {episode:'housing',chapter:2,stage:'chapter-two',origin:housingKind(game.personal)};
  const rent=game.housingRent;
  return {episode:'housing',chapter:rent?housingRentChapter(rent.scene):1,
    stage:rent?.scene??settlementOf(game)?.phase,origin:housingPhones()&&!rent?'rent':housingKind(game.personal)};
}

function showAlley(plan) {
  alleyRoom=null;
  alley.enterPlan(plan);
  hud();
}

function useAlleyDoor(site,plan) {
  alleyRoom=site;
  if(site.id===plan.target)plan.continue();
  else setPanel({kind:'episode-alley-room',site});
}

function returnToAlley() {
  if(alley.active)showAlley(alley.active);
}

function openEpisodeAlley(area) {
  if(alley.active?.episode===area.episode&&alley.active.stage===area.stage){returnToAlley();return;}
  if(area.episode==='housing'&&area.stage==='chapter-two'){showHousingChapterTwo();return;}
  if(area.episode==='housing'&&housingAlleyTarget[area.stage]){housingWalk(area.stage);return;}
  if(area.episode==='housing'&&rentAlleyDoor[area.stage]){rentWalk(area.stage);return;}
  if(area.episode==='health'&&healthAlleyTarget[area.stage]){
    healthWalk({kind:'health-episode',back:{kind:'phone',tab:'future',section:healthEpisodeSection}});
    return;
  }
  const tasks=area.stage==='done'||area.stage==='handoff'?
    ['골목에서 다시 보고 싶은 곳 둘러보기','미래 폰에서 내 기록 보기']:
    ['미래 폰에서 이야기 이어가기','필요한 장소가 열리면 길 따라 걷기'];
  showAlley({...area,tasks,enter:site=>setPanel({kind:'episode-alley-room',site})});
}

function housingWalk(phase) {
  const target=housingAlleyTarget[phase];
  const tasks={
    villa:['해든빌 앞에서 유리 만나기','부동산에서 계약 서류 확인하기'],
    office:['부동산에서 등기부와 특약 확인하기','계약 자리의 말을 근거로 확인하기'],
    center:['주민센터로 걸어가기','전입신고를 지금 할지 정하기'],
  };
  if(!target)return false;
  const plan={...episodeAlleyArea(),target,tasks:tasks[target],
    counter:housingPhones()?housingCounter(settlementOf(game)):undefined,
    onWalk:housingPhones()&&housingLessonStep===3?()=>{
      rememberHousingLesson(nextHousingLesson(housingLessonStep,'walk'));
      claimAlleyWalkHint();
      gameplayHelp.scene.sync({});
      alley.active.onWalk=null;
    }:undefined,
    continue:()=>settlementWalking(game)?settlementFlow.arrive():settlementFlow.resume()};
  showAlley({...plan,enter:site=>useAlleyDoor(site,plan)});
  return true;
}

function healthWalk(next) {
  const phase=game.health.phase,target=healthAlleyTarget[phase];
  const tasks=phase==='room'?['내 방에서 검진 안내와 단서 확인하기','학교에서 선배와 이야기하기']:
    phase==='result-room'?['내 방에 도착한 결과지 펼치기','놓친 줄을 확인하고 다음 행동 정하기']:
    phase==='checkup'?['검진 병원에 가기','검진을 마치고 결과지 확인하기']:
    ['학교 벤치로 가기','선배의 말을 단서와 대조하기'];
  const plan={...episodeAlleyArea(),target,tasks,continue:()=>setPanel(next)};
  showAlley({...plan,enter:site=>useAlleyDoor(site,plan)});
}

function rentWalk(scene) {
  const target=rentAlleyDoor[scene];
  const tasks=scene==='brief'?['주민센터에서 결과 확인하기','월 소득과 기준 비교하기']:
    scene==='work'?['카페에서 사장님 만나기','알바 시간을 늘릴 수 있는지 묻기']:
    scene==='missed'?['해든빌에서 미래의 내 문자 확인하기','지금 할 수 있는 일 찾아보기']:
    ['카페에서 통장과 공고 살펴보기','유리의 말과 내 조건 확인하기'];
  const plan={...episodeAlleyArea(),target,tasks,continue:showHousingRent};
  showAlley({...plan,enter:site=>useAlleyDoor(site,plan)});
}
const housingWorldTask=document.createElement('p');
housingWorldTask.className='housing-task housing-world-task';
housingWorldTask.hidden=true;
root.append(housingWorldTask);
let pausedInvestigation=null;
paperReopen.addEventListener('click',()=>{
  pausedInvestigation=null;
  settlementFlow.resume();
});

function putDownPaper() {
  if(panel.kind==='settlement-tip'){closeRoadAnswer();return;}
  if(panel.kind==='settlement-office-paper'||settlementOf(game)?.officeClues&&/^registry/.test(settlementOf(game).phase)){
    settlementFlow.action('office-return');return;
  }
  pausedInvestigation=settlementOf(game).phase;
  setPanel(null);
  paperReopen.focus({preventScroll:true});
}

function atChapterOneTeaser() {
  const record=chapterOneTeaser&&housingPhones()?settlementOf(game):null;
  return record?.phase==='ending'&&record.shot>=2;
}

function authoredPhoneMode(candidate) {
  if(atChapterOneTeaser()&&candidate.kind==='settlement-scene')return null;
  const settlement=settlementOf(game);
  return storyPhoneMode(candidate,{
    healthPhase:game?.health?.phase,settlementPhase:settlement?.phase,
    endingPage:settlement?.phase==='ending'&&!isHousingStory(game)?settlementEndingPage(settlement.shot).page:undefined,
    aidScene:game?.chapterTwo?.scene,wallScene:game?.chapterThree?.scene,
    rentScene:game?.housingRent?.scene,rentPaper:game?.housingRent?.paper,housingChapterTwoView:game?.housingChapterTwo?.view,
    chapterV2:housingPhones(),
    secondScene:candidate.chapter===2&&isSecondV2(game)?secondView(game).type:undefined,
    thirdScene:candidate.chapter===3&&isThirdV2(game)?thirdView(game).type:undefined,
  });
}

function notebookRecords(candidate) {
  const health=selectedAlleyEpisode==='health'&&game.health;
  const rent=!health&&game.housingRent;
  const room=healthRoom.scenes[health?.phase]??healthRoom.scenes.room;
  const scene=alleyRoom?.art||(health?room.image:rent?'/scenes/alley-cafe.webp':officeArt);
  const tab=candidate.notebookTab;
  if(tab==='diary'){
    if(health) {
      const diary=health.outcome?[...healthStory.prologue.journal.slice(1),healthStory.outcomes[health.outcome].line]:healthStory.prologue.journal;
      return clueNotebook({scene,tab,diary,tabAction:'notebook-record-tab'},esc);
    }
    return overlayContent(game,{kind:'phone',tab:'future',section:'diary',notebookScene:scene,
      useAidStory,housingStory:isHousingStory(game)},mapState());
  }
  if(tab==='cards')return recordNotebook({tab,title:'내 카드',scene,body:myCards(game)},esc);
  const items=health?healthNotebookItems:rent?rentNotebookItems(game):
    housingNotebookItems(housingOfficeDocs(settlementScript.monthly_rent_won,contract.special_clause.big_line));
  const found=health?.clues??rent?.clues??settlementOf(game)?.officeClues??[];
  return clueNotebook({scene,tab,items,found,focus:candidate.notebookFocus,tabAction:'notebook-record-tab'},esc);
}

function setPanel(next) {
  if(chapterOneLocked(game)&&['map','map-places','transport-map','transport-pick','scooter','pm-license','bus-stop','bus-wait','bike-rental'].includes(next?.kind)) {
    next=null;
    updateGuide();
  }
  const compact=episodeAlleyArea();
  if(!next&&compact){openEpisodeAlley(compact);return;}
  alley.invalidateBackdrop();
  clearTimeout(openingTimer);
  if (next?.kind!=='key'&&!impact) freezeUntil=0;
  const open=!!panel,previous=panel?.kind;
  if(isAlleyPanel(panel)&&!isAlleyPanel(next))alley.resetInput();
  const openingTown=!next&&previous==='diary-end'&&panel.recovered&&depthOf(game).townWelcomePending;
  if(openingTown){game=depthPatch(game,{townWelcomePending:false});save();}
  if(previous!==next?.kind&&thoughtEvents.has(previous))thoughtTimer.event();
  if(previous==='housing-cut'&&next?.kind!=='housing-cut')delete sheet.dataset.housingRenderer;
  if(previous==='opening'&&next?.kind!=='opening') {
    openingDirector?.dispose();openingDirector=null;
    delete sheet.dataset.openingRenderer;
    delete sheet.dataset.openingPerspective;
  }
  if(previous!==next?.kind&&['depth-decor','campus-dating'].some(kind=>[previous,next?.kind].includes(kind)))angleSnap=true;
  const trayScroll=previous==='depth-decor'&&next?.kind===previous&&panel.tab===next.tab?
    sheet.querySelector('.tray-scroll')?.scrollLeft:0;
  const notebookScroll=previous===next?.kind&&panel?.notebookTab===next?.notebookTab?
    sheet.querySelector('.notebook-list-scroll')?.scrollTop:0;
  if (!open && next) returnFocus=document.activeElement;
  const isPhone=['phone','c3-phone'].includes(next?.kind),enteringPhone=isPhone&&next.kind!==previous;
  const mode=phoneMode(next,authoredPhoneMode),fullPhone=!!mode,wasFullPhone=root.hasAttribute('data-phone-mode');
  const storyScreen=storyScreenEpisode(next,game,isHousingStory(game),housingPhones());
  const wasStoryScreen=root.hasAttribute('data-story-screen');
  const smallAlley=isAlleyPanel(next)||next?.kind==='episode-alley-room';
  const wasSmallAlley=root.hasAttribute('data-small-alley');
  const wasCompact=root.hasAttribute('data-episode-world');
  const blocksWorld=fullPhone||!!storyScreen||smallAlley||!!compact;
  const newNotice=isPhone?phoneNotice:null;
  const incoming=newNotice??(isPhone&&!enteringPhone?panel?.incoming:null);
  if(newNotice)phoneNotice=null;
  panel=isPhone?{...next,incoming}:next;
  if(pausedInvestigation&&settlementOf(game)?.phase!==pausedInvestigation)pausedInvestigation=null;
  paperReopen.hidden=!!panel||!pausedInvestigation;
  if(!paperReopen.hidden)paperReopen.textContent=pausedInvestigation==='clause-key'?'특약 다시 보기':'등기부 다시 보기';
  audio.duck(blocksWorld||quietPanels.has(panel?.kind)||quietPanels.has(panel?.back?.kind));
  const checkingOut=panel?.kind==='housing-checkout'||panel?.back?.kind==='housing-checkout';
  if(fullPhone!==wasFullPhone||!!storyScreen!==wasStoryScreen||smallAlley!==wasSmallAlley||!!compact!==wasCompact||checkingOut!==root.hasAttribute('data-checkout-open')) {
    root.toggleAttribute('data-checkout-open',checkingOut);
    const checkoutControls='#world,.heading,.mini,#markers,#joystick,#run,#look-actions,#thought,#room-actions,.bottom,#coach';
    for(const field of root.children) {
      if(field===sheet)continue;
      const coach=field.id==='scene-coach'||field.id==='rebuttal-coach';
      field.inert=!coach&&(smallAlley||!!storyScreen||fullPhone||!!compact||checkingOut&&field.matches(checkoutControls));
    }
  }
  if(storyScreen)root.dataset.storyScreen=storyScreen;
  else delete root.dataset.storyScreen;
  if(fullPhone!==wasFullPhone) {
    clearInterval(futurePhoneClockTimer);
    if(fullPhone)futurePhoneClockTimer=setInterval(()=>refreshFuturePhoneClock(sheet),15000);
  }
  root.toggleAttribute('data-future-phone',mode==='future');
  if(mode)root.dataset.phoneMode=mode;
  else delete root.dataset.phoneMode;
  root.toggleAttribute('data-seoul',!!game?.chapterThree&&!isWallChapter(game));
  root.toggleAttribute('data-seoul-cut',!!panel?.cinematic&&settlementOf(game)?.phase!=='office-journey');
  if(friendTest) {
    recordChapterOne();
    recordScreen();
    if(panel?.kind==='diary-end'&&diaryChapter(game)===1&&diaryFragment(game,1)||
      panel?.kind==='clear'&&panel.beat>=story.chapter_end.beats.length-1){friendTest.finishChapterOne();friendTest.finish();}
  }
  root.toggleAttribute('data-table',!!tableActive());
  if (panel) {
    keyboard.clear();resetStick();walkPath=[];
    stopSafeTrip();
    if (pendingMount) {pendingMount=null;hud();}
  }
  if(blocksWorld&&!wasFullPhone&&!wasStoryScreen&&!wasSmallAlley) {
    for(const id of cameraTouches.keys())if(surface.hasPointerCapture(id))surface.releasePointerCapture(id);
    cameraTouches.clear();gesture=null;pinch=null;orbitVelocity=0;tiltVelocity=0;
  }
  sheet.dataset.kind=panel?.kind||'';
  const officePhase=settlementOf(game)?.phase;
  const officePanel=!!panel&&!panel.chapter&&settlementOf(game)?.officeClues&&
    /^(inspect-office$|registry|rebut-|rebut1-|clause|sign$|late$)/.test(officePhase);
  sheet.toggleAttribute('data-office-art',!!officePanel);
  if(officePanel)sheet.style.setProperty('--office-art',`url("${officeArt}")`);
  else sheet.style.removeProperty('--office-art');
  sheet.toggleAttribute('data-housing-wake',panel?.entry==='housing-roommate'&&panel.mandatory);
  sheet.toggleAttribute('data-car-stop',panel?.kind==='patrol'&&game?.mobility.notice?.officer?.kind==='car');
  if(portraitAudit)sheet.dataset.dialogueEntry=panel?.entry??'';
  root.toggleAttribute('data-panel-open',!!panel);
  root.toggleAttribute('data-small-alley',smallAlley);
  root.toggleAttribute('data-episode-world',!!compact);
  root.toggleAttribute('data-alley-room',!!panel&&!!alleyRoom&&!isAlleyPanel(panel));
  root.toggleAttribute('data-housing-focus',focusHousingStory(game));
  syncFollowButton();
  const housingUi={esc,head:settlementHead,button:settlementButton,footer:settlementFooter,portrait:portraitSlot};
  const content=panel?isAlleyPanel(panel)?alley.markup(esc):
    panel.kind==='notebook-records'?notebookRecords(panel):
    panel.kind==='housing-phone-lesson'?housingPhoneLesson(game,panel,housingUi):
    panel.kind==='episode-alley-room'?`<div class="alley-room-scene"><img src="${esc(panel.site.art)}" alt="">
      <header><h2 id="panel-title">${esc(panel.site.name)}</h2><button type="button" class="alley-exit" data-action="alley-exit">나가기</button></header></div>`:
    panel.kind==='housing-rent-story'?
    housingRentSecondScreen(game,housingUi,panel)||rentWallScreen(game,housingUi)||rentEndingScreen(game,housingUi):
    panel.kind==='housing-ch2-demo'?housingCh2DemoScreen(game,game.housingChapterTwo,housingUi,{demo:demoMode,surveyUrl}):
    panel.kind==='health-episode'?
    healthScreen(game.health,{...panel,guide:healthGuide.value,edit:hotspotEdit},
      {esc,button:settlementButton,footer:settlementFooter,playerName:futurePhoneProfile(game).name,ownedCards:game.cards}):
    panel.kind==='wall-story'?
    wallScreen(game,{esc,head:settlementHead,button:settlementButton,footer:settlementFooter,myCards,realOpenScreen,portrait:portraitSlot}):
    panel.kind==='aid-story'?
    aidScreen(game,{esc,head:settlementHead,button:settlementButton,footer:settlementFooter},panel.compareOpen):
    panel.kind.startsWith('settlement-')?
    settlementOverlay(game,{...panel,useAidStory,housingStory:isHousingStory(game),chapterV2:housingPhones()&&!panel.chapter,
      edit:hotspotEdit,demoMode,chapterOneTeaser,surveyUrl},
      {esc,head:settlementHead,button:settlementButton,footer:settlementFooter}):
    overlayContent(game,{...panel,useAidStory,fpsEnabled,textSize:reduced.textSize,reduceMotion:reduced.matches,test:friendTest?.data,
      sound:audio.settings(),showMovementHud,alwaysSkipRides,showDeveloperTools,healthGuide:healthGuide.value,
      alwaysClueHints,notebookScene:alleyRoom?.art||(selectedAlleyEpisode==='health'?healthRoom.scenes.room.image:undefined),
      housingStory:isHousingStory(game),housingFocus:focusHousingStory(game),housingPhones:housingPhones(),smallMapEnabled,alleyStick},mapState()):'';
  const notice=incoming?`<aside class="phone-incoming" role="status">${phoneNoticeMarkup({app:incoming[0],text:incoming[1]},esc)}</aside>`:'';
  const entrance=fullPhone&&!wasFullPhone?' future-phone-rise':'';
  const healthPhase=panel?.kind==='health-episode'?game.health.phase:null;
  const housingLock=mode==='future'&&['settlement-intro','housing-phone-lesson'].includes(panel?.kind)&&officePhase==='lock';
  const phoneSource=panel?.switchFrom??panel;
  const prologueClock=housingPhones()&&['settlement-intro','housing-phone-lesson'].includes(phoneSource?.kind);
  const status=fullPhone?futurePhoneStatus({...diaryOf(game),mode,switchable:housingPhones(),
    storyClock:prologueClock?housingPhoneClock:housingLock?'3:12':undefined}):'';
  const contact=['room','result-room','bench','outcome'].includes(healthPhase)?
    `<footer class="health-contact">${healthStory.contact.split(' / ').map(esc).map(line=>`<span>${line}</span>`).join(' / ')}</footer>`:'';
  const body=fullPhone?`${status}${notice}<div class="future-phone-content">${content}</div>`:
    healthPhase?`<div class="health-content">${content}</div>${contact}`:content;
  sheet.innerHTML=panel?`<section class="panel ${panel.kind}${entrance}" role="dialog" aria-modal="true"
    aria-labelledby="${fullPhone?'future-phone-title':'panel-title'}" tabindex="-1">${body}</section>`:'';
  if(atChapterOneTeaser()||panel?.kind==='housing-ch2-demo') {
    const teaser=sheet.querySelector('[data-demo-teaser]');
    if(teaser)runDemoTeaser(teaser);
  }
  syncClueHints();
  syncInvestigationView();
  alley.syncGestures();
  const showRoomArt=!!alleyRoom&&!fullPhone&&['settlement-scene','housing-rent-story'].includes(panel?.kind);
  sheet.toggleAttribute('data-alley-art',showRoomArt);
  if(showRoomArt)sheet.style.setProperty('--alley-room-art',`url("${alleyRoom.art}")`);
  else sheet.style.removeProperty('--alley-room-art');
  if(alleyRoom&&['room','result-room'].includes(healthPhase)&&!panel?.object&&!panel?.notebook) {
    const roomTop=sheet.querySelector('.health-room-top > div');
    if(roomTop){
      roomTop.closest('.health-room-layout').setAttribute('data-alley-exit','');
      roomTop.insertAdjacentHTML('beforeend','<button type="button" class="alley-exit" data-action="alley-exit">나가기</button>');
    }
  } else if(alleyRoom&&!fullPhone&&(
    panel?.kind==='settlement-scene'&&['yuri','office'].includes(officePhase)||
    panel?.kind==='housing-rent-story'&&['investigate','brief','work'].includes(game.housingRent.scene)||
    healthPhase==='checkup')) {
    const heading=sheet.querySelector('.panel-head,.health-heading');
    heading?.insertAdjacentHTML('beforeend','<button type="button" class="alley-exit" data-action="alley-exit">나가기</button>');
  }
  const chapterOneV2=housingPhones()&&!game?.housingRent&&!panel?.chapter;
  const task=!atChapterOneTeaser()&&panel?.kind!=='housing-ch2-demo'&&isHousingStory(game)?housingTask(game,panel?.switchFrom??panel,chapterOneV2):'';
  housingWorldTask.hidden=!task||!!panel;
  housingWorldTask.textContent=task?'지금 할 일 · '+task:'';
  const rebuttal=sheet.querySelector('.rebuttal');
  if(panel&&task&&!rebuttal) {
    const counter=chapterOneV2?`<b class="housing-task-counter">${housingCounter(settlementOf(game))}</b>`:'';
    const markup=`<div class="housing-task"><span>지금 할 일 · ${esc(task)}</span>${counter}</div>`;
    if(fullPhone)sheet.querySelector('.future-phone-status').insertAdjacentHTML('afterend',markup);
    else if(sheet.querySelector('.clue-notebook')) {
      const taskBar=sheet.querySelector('.notebook-tabs');
      taskBar.insertAdjacentHTML('beforebegin',`<p class="notebook-task housing-task">${esc(task)}</p>`);
    } else {
      const taskArea=sheet.querySelector('.story-screen-frame,.paper-investigation > header')??sheet.firstElementChild;
      taskArea.insertAdjacentHTML('afterbegin',markup);
    }
  }
  const landlordGuide=chapterOneV2&&panel?.kind==='settlement-rebuttal'&&officePhase==='rebut-landlord';
  const testimony=landlordGuide?settlementOf(game).rebuttal:null;
  if(housingLessonStep===5&&testimony?.verdict==='correct'&&testimony.mode==='result'){
    rebuttal.querySelector('[data-action="settlement-rebuttal-next"]').closest('.panel-buttons')
      .insertAdjacentHTML('beforebegin',housingAcknowledgePractice(settlementButton));
  }
  if(fullPhone) {
    const back=sheet.querySelector('.panel-head .close');
    if(back){back.setAttribute('aria-label','이전 화면');back.textContent='‹';}
  }
  syncSoundControls();
  if(newNotice) {
    clearTimeout(phoneNoticeTimer);
    phoneNoticeTimer=setTimeout(()=>{
      if(panel?.incoming===incoming){panel.incoming=null;sheet.querySelector('.phone-incoming')?.remove();}
    },3000);
  }
  if(panel?.kind==='depth-grid-debug'&&panel.draw)panel.draw(sheet.querySelector('.grid-debug-map'),panel.origin,panel.target,panel.path,panel.grid);
  if(trayScroll)sheet.querySelector('.tray-scroll').scrollLeft=trayScroll;
  if(notebookScroll) {
    const scroller=sheet.querySelector('.notebook-list-scroll');
    if(scroller)scroller.scrollTop=notebookScroll;
  }
  const mini=panel&&panel.kind!=='depth-decor'&&miniLessons[panel.kind];
  if(mini&&!(depthOf(game).mini??[]).includes(panel.kind)) {
    const heading=sheet.querySelector('.panel-head');
    heading?.insertAdjacentHTML('afterend',`<aside class="mini-coach"><i aria-hidden="true">☞</i><p>${esc(mini)}</p><button type="button" data-action="depth-mini" data-value="${panel.kind}" aria-label="안내 닫기">×</button></aside>`);
    heading?.parentElement.querySelector('button:not(.close):not([data-action="depth-mini"]):not(:disabled)')?.classList.add('coach-target');
  }
  arrivals.render();
  const rewrite=game&&changedFutureNotice(game,panel);
  if(rewrite)livePhoneBanners.show(...rewrite);
  animateDiaryPaper(sheet,reduced.matches);
  portraits.show(sheet,game?.personal);
  if (panel) sheet.querySelector('.panel').focus({preventScroll:true});
  else if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  if(previous==='phone'&&!panel)tutorialMark('phone-close');
  paintCoach();
  const settlement=settlementOf(game);
  gameplayHelp.rebuttal.sync(panel?.kind==='settlement-rebuttal'&&!panel.chapter&&settlement?.phase==='rebut-landlord'&&
    !chapterOneV2,settlement?.rebuttal);
  if(!hotspotEdit) {
    const current=panel;
    const syncSceneCoach=()=>{
      if(panel!==current)return;
      const rehearsal=panel?.kind==='housing-phone-lesson'&&panel.replay;
      const lesson=(rehearsal||chapterOneV2)&&housingTutorialFocus(rehearsal?panel.step:housingLessonStep,panel,testimony);
      const chapterTwoHint=panel?.kind==='housing-ch2-demo'&&chapterTwoDemoFocus(game.housingChapterTwo);
      const lessonOwnsScene=chapterOneV2&&(panel?.entryHome||panel?.kind?.startsWith('settlement-office'));
      const firstOffice=panel?.kind==='settlement-office'&&!settlement?.officeClues?.length;
      gameplayHelp.scene.sync({
        lesson:chapterTwoHint?{...chapterTwoHint,coach:'chapter-two',rail:!chapterTwoHint.spotlight,skip:()=>chapterTwoDemoAction('skip-hint')}:
          lesson&&{...lesson,skip:()=>housingLessonAction('skip'),
            enforce:rehearsal||panel.kind==='housing-phone-lesson'||lesson.enforce},
        home:useAidStory&&!lessonOwnsScene&&panel?.entryHome&&panel.section==='home',
        phase:!useAidStory||lessonOwnsScene?undefined:settlement?.phase,
        kind:firstOffice?'settlement-office':!useAidStory||lessonOwnsScene?undefined:panel?.kind,chapter:panel?.chapter,
        solved:!!sheet.querySelector('.paper-investigation [data-paper-clue][aria-pressed=true]'),
        rewritten:settlement?.late===false,
      });
    };
    const rise=fullPhone&&sheet.firstElementChild.getAnimations().find(animation=>animation.animationName==='future-phone-rise');
    if(rise){gameplayHelp.scene.sync({});rise.finished.then(syncSceneCoach,syncSceneCoach);}
    else syncSceneCoach();
  }
  if(!next&&['settlement-intro','settlement-travel'].includes(previous)&&settlementOf(game)?.phase==='walk-mentor'){
    gameplayHelp.armTown();
    gameplayHelp.showPractice();
  }
  if(settlementActive(game))settlementHint.hidden=!!panel||!settlementWalking(game)||settlementNear();
  if(openingTown){hud();feedback.announce(townUnlockedMessage,'story',{hold:5200,importance:3});}
}

const cutMotionTimes=[2700,2900,3900,3000,3000,4100,2500,4200,4500,4250];
function showOpening(index=0) {
  setPanel({kind:'opening',index,startedAt:performance.now(),image:openingImages[index+1]});
  if(!openingDirector&&!openingLoad) {
    const personal=game.personal;
    openingLoad=import('./opening-scene.mjs').then(({roomOpening})=>{
      if(panel?.kind!=='opening'||game?.personal!==personal)return;
      const room=getPersonalRoom();
      openingDirector=roomOpening(room,roomPlayer.root,{date:game.brain.date,outfit:personal.playerOutfit});
    }).catch(error=>console.warn('3D 오프닝을 불러오지 못했어요.',error)).finally(()=>{openingLoad=null;});
  }
  if(index===0||index===2||index===6) audio.cut(index);
}
function resumeHousingIntro() {
  const step=game.housingStory.intro;
  if(step==='done')return false;
  if(step==='roommate') {
    enterPersonalRoom();
    say('housing-roommate',roommateGreeting,()=>{
      game=advanceHousingIntro(game);save();showOpening();
    },undefined,{mandatory:true,wakeAt:performance.now()});
    return true;
  }
  setPanel({kind:'housing-cut',step,startedAt:performance.now(),mandatory:true});
  loadHousingCut();
  return true;
}

function loadHousingCut() {
  if(!housingCutDraw&&!housingCutLoad) {
    const outfit=game.personal.playerOutfit;
    housingCutLoad=import('./housing-cut-scene.mjs').then(({housingCuts})=>{housingCutDraw=housingCuts(outfit);})
      .catch(error=>console.warn('통학 컷을 불러오지 못했어요.',error)).finally(()=>{housingCutLoad=null;});
  }
}

function continueHousingIntro(skip=false) {
  if(panel?.kind!=='housing-cut')return;
  game=advanceHousingIntro(game,skip);
  save();
  if(resumeHousingIntro())return;
  angleSnap=true;setPanel(null);hud();updateGuide();
  showStreetNotice('가방 안의 낯선 폰이 켜졌다. 통학비 기록이 열렸다.','story',3200);
}

function openHousingQuest() {
  if(!firstHousingQuest(game)||!game.story.charged)return;
  if(!diaryPage(game,firstHousingDiary).open&&diaryEnabled(game)) {
    setPanel({kind:'phone',tab:'future',section:'diary',entry:firstHousingDiary});return;
  }
  setPanel({kind:'housing-first'});
}

function resumeAt(id,indoors=false) {
  roomOpen=false;roomThird=false;roomTarget=null;walkPath=[];running=false;
  stopSafeTrip();view=indoors?'inside':'overhead';outsideView='overhead';place=indoors?id:'';
  const at=approaches[id];
  if(indoors){position.set(at.x,0,at.z);sceneFor(id);}
  else setWalkPosition(at.x,at.z);
  priorNear='';angleSnap=true;placeLandlord();
}

function showDormCheckout() {
  setPanel({kind:'housing-checkout',mandatory:true});
}

function housingAction(action,value) {
  const current=panel;
  if(action==='next'||action==='skip'){continueHousingIntro(action==='skip');return;}
  if(action==='open'){openHousingQuest();return;}
  if(action==='task'&&current.kind==='housing-first'){
    setPanel({...current,task:value});return;
  }
  if(action==='card') {
    if(current.kind==='housing-checkout'&&checkoutDue(game)&&game.housingStory.storage&&value==='jeonip') {
      game=addCard(game,value);save();
    }
    if(current.kind==='housing-first'&&current.task==='transport'&&firstHousingQuest(game)==='commute'&&['kpass','ieung_pass'].includes(value)) {
      game=addCard(game,value);save();
    }
    if(game.cards.includes(value)&&cardsFor(game)[value])setPanel({kind:'card',id:value,back:current});
    return;
  }
  let next=game;
  if(current.kind==='housing-first'&&action==='check') {
    next=checkHousingTask(game,value);
    if(next===game)return;
    if(value==='transport')next=addCard(next,'kpass','ieung_pass');
    game=next;save();setPanel({...current,task:value});return;
  }
  if(current.kind==='housing-first'&&action==='finish') {
    next=sealHousingQuest(game);
    if(next===game)return;
    game=rewriteDiary(next,firstHousingDiary);
    save();hud();updateGuide();playKeySound();showDiaryRewrite(firstHousingDiary);
    return;
  }
  if(current.kind==='housing-rental-choice'&&action==='move') {
    next=moveFromCommute(game,value);
    if(next===game)return;
    game=next;
    if(value==='rent'){resumeAt('home');guide='objective';stampMorning();}
    setPanel(null);save();hud();updateGuide();return;
  }
  if(current.kind==='housing-last-train'&&action==='late') {
    next=resolveLastTrain(game,value);
    if(next===game)return;
    game=sleepThroughDiaryDay(next);
    resumeAt(value==='taxi'?'familyHome':'campus',value==='taxi');stampMorning();
    setPanel(null);save();hud();updateGuide();
    showStreetNotice(value==='taxi'?'택시비를 내고 집에 왔다. 다음 날 아침이다.':'유리 집에서 자고 다음 날 함께 학교에 왔다.','story',4600);
    return;
  }
  if(current.kind==='housing-checkout'&&action==='storage') {
    next=storeDormLuggage(game,value);
    if(next!==game){game=next;save();showDormCheckout();}
    return;
  }
  if(current.kind==='housing-checkout'&&action==='checkout-move') {
    next=leaveDormForRoom(game);
    if(next===game)return;
    game=next;resumeAt('home');stampMorning();setPanel(null);save();hud();updateGuide();
    showStreetNotice('서창리 원룸으로 짐을 옮겼다.','story',4000);
  }
}

function nextCut() {
  if(panel?.kind!=='opening')return;
  if(panel.index+1<story.opening.shots.length)showOpening(panel.index+1);
  else endOpening();
}
function endOpening() {
  if(panel?.kind!=='opening')return;
  game={...game,story:{...game.story,openingSeen:true}};
  save();
  if(!tutorialOf(game)){
    startLessons();
    roomThird=true;roomPosition.set(.06,0,-.51);angleSnap=true;hud();
  } else setPanel({kind:'charger'});
}
function showGlitch(event,finish) {
  if(pendingDiaryRewrite) {
    const id=pendingDiaryRewrite;pendingDiaryRewrite='';
    showDiaryRewrite(id,finish);return;
  }
  setPanel({kind:'glitch',event});
  openingTimer=setTimeout(()=>{if(panel?.kind==='glitch')finish();},event.id==='helmet'?1100:2100);
}

function showDiaryRewrite(id,finish=()=>setPanel({kind:'phone',tab:'future',section:'diary',entry:id})) {
  setPanel({kind:'diary-rewrite',id,finish,mandatory:true});
}

function diaryActionName(step) {
  return {rumor:'소문 듣기',person:'단서 물어보기',board:'게시판 단서 확인',final:'결정적 순간 시작'}[step]??'내 방 보기';
}

function nearDiaryLens(id) {
  const site=lensLocation(game,id);
  if(!site)return false;
  if(id==='desk')return roomOpen&&roomNear==='desk';
  if(site.indoor)return view==='inside'&&place===site.place&&!roomOpen;
  return view!=='inside'&&!rideType()&&where(site,position.x,position.z)<10;
}

function openDiaryLens(id) {
  const scene=lensScene(id);
  if(!scene||scene.chapter>diaryChapter(game)||settlementAppLock(game,'lens'))return;
  const back={kind:'phone',tab:'future',section:'lens',back:panel?.back};
  if(nearDiaryLens(id)) {
    angleSnap=true;setPanel({kind:'diary-lens',id,back,vantage:lensVantage(lensLocation(game,id))});return;
  }
  if(settlementActive(game)) {
    setPanel({...back,lensHint:scene.place+' 근처에서 렌즈를 열 수 있어요.'});return;
  }
  guide='lens:'+id;updateGuide();setPanel({kind:'map',back});hud();
}

function diaryLocation(id,step) {
  if(id===firstHousingDiary&&game.housingStory.origin!=='rent')return null;
  const scene=diaryScenes[id];
  if(!scene||step==='search'||step==='board'&&scene.boardSite==='gaps'||step==='final'&&!scene.finalSite)return null;
  const npc=step==='rumor'?scene.rumor[0]:step==='person'?scene.person[0]:
    step==='final'&&scene.finalSite==='landlord'?'landlord':null;
  const location=npc?gamePoint(npc,game.personal).place:
    step==='bed'?'home':step==='board'?scene.boardSite:scene.finalSite;
  if(location==='street')return {...destinationFor(npc),indoor:false,label:points[npc].name};
  const key=location==='home'?housingPlace(game.personal):location==='hall'?studentHall(game.personal):
    location==='prof'?professorPlace(game.personal):location==='career'?points.career.place:location;
  const site=byPlace[key];
  return site?{...approaches[key],place:key,indoor:site.interior,label:site.title}:null;
}

function nearDiaryScene(id,step) {
  if(step==='bed')return false;
  const site=diaryLocation(id,step);
  if(!site)return false;
  return site.indoor?view==='inside'&&place===site.place&&!roomOpen:
    view!=='inside'&&!rideType()&&where(site,position.x,position.z)<2.35;
}

function localDiaryRumor() {
  if(!game||!diaryEnabled(game)||roomOpen||rideType())return null;
  const [kind,id,step]=guide.split(':');
  const nearby=row=>(row.main||!chapterOneLocked(game))&&diaryStage(game,row.id)==='rumor'&&nearDiaryScene(row.id,'rumor');
  const selected=kind==='diary'&&step==='rumor'&&diaryEntry(id);
  if(selected&&nearby(selected))return selected.id;
  const chapter=diaryChapter(game);
  return diaryEntries.find(row=>row.chapter===chapter&&nearby(row))?.id??null;
}

function hasLocalRumor() {
  if(!game||chapterOneLocked(game)||!available(game,'side')||roomOpen||rideType())return false;
  const near=view==='inside'?place==='cafe':where(destinationFor('yuri'),position.x,position.z)<2;
  return near&&Object.keys(investigations).some(id=>!depthOf(game).clues[id]?.includes('talk'));
}

function openDiaryQuest(id,message) {
  if(isSecondV2(game)&&game.chapterTwo.phase!=='complete'&&diaryEntry(id)?.chapter===2){showSecondScene();return;}
  if(id===firstHousingDiary&&firstHousingQuest(game)){openHousingQuest();return;}
  if(diaryPage(game,id).open)setPanel({kind:'diary-quest',id,message});
}

function visitDiary(id,step) {
  if(!['rumor','person','board','search','final','bed'].includes(step))return;
  if(step==='rumor'&&chapterOneLocked(game)&&!diaryEntry(id)?.main)return;
  const stage=diaryStage(game,id);
  if(step==='rumor'&&stage!=='rumor'||['person','board','search'].includes(step)&&stage!=='clues'||
    step==='final'&&!diaryByDeadline(game,id))return;
  if(step==='search'){setPanel({kind:'phone',tab:'future',section:'search'});return;}
  if(step==='board'&&diaryScenes[id].boardSite==='gaps') {
    setPanel({kind:'depth-internet',tab:'gaps',diaryBoard:id,back:{kind:'diary-quest',id}});
    return;
  }
  const site=diaryLocation(id,step);
  if(!site||nearDiaryScene(id,step)){playDiaryScene(id,step);return;}
  guide='diary:'+id+':'+step;
  if(chapterOneLocked(game)&&step==='bed'&&place===site.place&&view==='inside'&&!roomOpen) {
    setPanel(null);enterPersonalRoom();return;
  }
  updateGuide();setPanel({kind:'map',back:panel});
  if(chapterOneLocked(game)&&view==='inside'&&!roomOpen)hud();
}

function playDiaryScene(id,step) {
  if(id===firstHousingDiary&&game.housingStory.origin!=='rent')return;
  const scene=diaryScenes[id],stage=diaryStage(game,id);
  if(!scene||diaryLocation(id,step)&&!nearDiaryScene(id,step))return;
  if(guide===`diary:${id}:${step}`){guide='';updateGuide();}
  if(step==='rumor'&&stage==='rumor') {
    if(id==='d1_yuri_deposit')meetLandlord(()=>openDiaryQuest(id));
    else say('diary-rumor',[scene.rumor],()=>{game=hearDiaryRumor(game,id);save();openDiaryQuest(id);});
    return;
  }
  if(['person','board'].includes(step)&&stage==='clues') {
    game=findDiaryClue(game,id,step);save();
    if(step==='person')say('diary-person',[scene.person],()=>openDiaryQuest(id));
    else openDiaryQuest(id,scene.board);
    return;
  }
  if(step!=='final'||!diaryByDeadline(game,id))return;
  const back={kind:'diary-quest',id};
  if(id==='d1_yuri_deposit'){setPanel({kind:'depth-present',npc:'landlord',spineId:id,back});return;}
  if(id==='d3_career'){setPanel({kind:'depth-route',from:'diary',back,spineId:id});return;}
  if(id==='d6_taeo_wage'&&game.chapterTwo) {
    game=diaryPatch(game,{playing:id});save();hud();
    if(!chapterFlow.tracker())chapterFlow.interact('boss');
    return;
  }
  setPanel({kind:'diary-choice',id,picked:[],back});
}

function finishDiaryScene(id,result='after',done) {
  if(!diaryByDeadline(game,id))return;
  game=finishDiaryQuest(game,id,result);
  if(id==='d1_yuri_deposit'&&result==='after')game={...game,story:storyUpdate({...game.story,deposit:true},'yuri_deposit')};
  guide='';save();hud();updateGuide();showDiaryRewrite(id,done);
}

function answerDiary(id,value) {
  if(!diaryByDeadline(game,id))return;
  if(id==='d2_loan'&&value==='submit') {
    game=submitDiaryLoan(game,panel.picked??[]);
    guide='';save();hud();updateGuide();showDiaryRewrite(id);
  } else if(id==='d4_transport') {
    if(value==='annual')finishDiaryScene(id);
    else setPanel({...panel,message:'태오: 그건 한 달치야. 열두 달을 더해 봐.'});
  } else if(id==='d5_culture')finishDiaryScene(id,value==='check'?'after':'missed');
  else if(id==='d7_accident'&&game.chapterTwo) {
    const next=chooseDiaryCommute(game,value);
    if(next===game)return;
    game=next;guide='';save();hud();updateGuide();
    if(game.chapterTwo.phase==='accident') {
      setPanel({kind:'blackout'});openingTimer=setTimeout(()=>setPanel({kind:'c2-accident'}),850);
    } else showDiaryRewrite(id,()=>setPanel({kind:'phone',tab:'future',section:'gallery'}));
  } else if(id===vacationDiary) {
    if(value==='plan')game=addCard(game,'work_experience');
    const dorm=housingKind(game.personal)==='dorm';
    finishDiaryScene(id,value==='plan'?'after':'missed',dorm?showDormCheckout:undefined);
  } else if(value==='finish')finishDiaryScene(id);
}

const playKeySound=audio.keyChime;

function showStreetNotice(line,type) {
  feedback.announce(line,type);
}

function watchRoad(near,t) {
  if(impact||exitTransition.active)return;
  const street=view==='inside'?null:streetAt(position.x,position.z);
  const walking=!safeThisFrame&&panel?.kind!=='patrol'&&!!street&&!rideType()&&street.type==='road';
  root.dataset.streetSurface=street?.type??'inside';
  root.toggleAttribute('data-road-warning',walking);
  if (walking&&!roadEntry) {
    gaveHorn=false;
    if (game&&!game.mobility.quietRoad) {
      game={...game,mobility:{...game.mobility,quietRoad:true}};
      save();showStreetNotice('차도예요. 가까운 인도로 이동해요.','road');
    }
  }
  if(walking&&near)audio.followHorn(near.distance/osm.scale,near.id);
  else if(roadEntry)audio.followHorn();
  if (walking&&!gaveHorn&&near&&street.roadGrade===near.grade&&t-hornAt>3400&&audio.horn(near.distance/osm.scale,near.id)) {
    gaveHorn=true;hornAt=t;
    root.dataset.hornCount=String(++hornCount);
  }
  if (!walking&&roadEntry) {
    feedback.dismiss('road');
  }
  if(!walking)roadTicket=null;
  roadEntry=walking;
  if(walking&&!chapterOneLocked(game)&&!panel&&!currentLesson(game)&&near?.distance<2.2&&street.roadGrade===near.grade&&roadSeconds>=2&&t>Math.max(nextRisk,recoveryUntil)) {
    nextRisk=t+800;
    const major=['primary','secondary','tertiary'].includes(street.roadKind);
    const outcome=checkRoadRisk(game,roadSeconds,major,roadTicket);
    game=outcome.state;roadTicket=outcome.ticket;save();
    if(outcome.accident)startTrafficAccident({major,fast:major&&near.distance<1.15});
  }
}

function startTrafficAccident({major=false,fast=false,reviewSeverity}={}) {
  if(impact||chapterOneLocked(game)&&!reviewSeverity)return;
  if(chapterFlow.traffic())return;
  const scooter=rideType()==='scooter';
  const severity=reviewSeverity??impactSeverity(chance(game.brain.seed,'impact/'+game.mobility.riskChecks),
    {major,fast,scooter,helmet:scooter?game.mobility.ride.helmet:true});
  startImpact({severity});
}

function startImpact(event) {
  impact={...event,at:performance.now(),charged:false};
  root.dataset.impact='hitstop';
  feedback.dismiss('road');
  root.removeAttribute('data-road-warning');
  if(!reduced.matches)freezeUntil=impact.at+hitStopSeconds*1000;
  keyboard.clear();stick.set(0,0);walkPath=[];
  stopSafeTrip();running=false;
  try{navigator.vibrate?.(60);}catch{ /* Optional haptics. */ }
  return true;
}

function chargeImpact() {
  impact.charged=true;
  if(impact.commit) {
    impact.commit();
    feedback.announce(`차에 부딪혔어요! 병원비 ${gameWon(impact.cost)}`,'crash',{importance:3});
    return;
  }
  if(impact.severity==='fatal') {
    feedback.announce('차에 부딪혔어요!','crash',{importance:3});return;
  }
  const safe=sidewalkPoint(position.x,position.z,12,true)??{x:byPlace.home.doorX,z:byPlace.home.doorZ};
  game=roadAccident(game,[safe.x,safe.z],impact.severity);
  const cost=game.mobility.hospital.cost;
  if(impact.severity==='minor')game=leaveHospital(game);
  save({quietFeedback:true});hud();
  feedback.announce(`차에 부딪혔어요! 병원비 ${gameWon(cost)}`,'crash',{importance:3});
}

function finishImpact() {
  const {severity,finish}=impact;
  impact=null;root.dataset.impact='standing';impactSpeech.hidden=true;
  recoveryUntil=performance.now()+9000;roadSeconds=0;roadTicket=null;
  player.root.rotation.x=0;player.root.rotation.z=0;
  if(finish){finish();return;}
  if(severity==='fatal') {
    game=depthPatch(game,{deathPending:true});save();setPanel({kind:'depth-death'});return;
  }
  if(severity==='severe')setPanel({kind:'hospital'});
}

function revealKey(id,finish) {
  setPanel({kind:'key',id,finish,mandatory:true});
  if(!reduced.matches)freezeUntil=performance.now()+210;
  playKeySound();
  try { navigator.vibrate?.([28,48,36]); } catch { /* Haptics depend on the device. */ }
}

function say(entry,lines,finish,choices,extra={}) {
  setPanel({kind:'dialogue',entry,lines:dialogueLines(lines,game.personal),index:0,finish,choices,...extra});
}

function offer(q) {
  say('quest-offer',q.offer,index=>{
    if (index!==undefined) game=chooseJob(game,q.id,index);
    save();
    const next=()=>setPanel({kind:'quest',q});
    const follow=q.after?.[index??0];
    if (follow) say('quest-followup',follow,next);else next();
  },q.choices);
}

function afterReward() {
  if(game.chapterTwo) {setPanel(null);return;}
  if (cleared(game)) { setPanel({kind:'clear'});return; }
  const q=currentQuest(game);
  if (q.giver==='sys'&&game.status[q.id]==='found') offer(q);
  else setPanel(null);
}

function finishQuest(q, target) {
  const prior=level(game);
  const settled=complete(game,q.id,target);
  if (settled===game) return;
  game=settled;
  if(q.id==='q1'&&game.housingStory.leasePending)game=housingPatch(game,{leasePending:false});
  if(game.depth?.side===q.id)game=depthPatch(game,{side:null});
  if(q.id==='q5'){game=strengthen(strengthen(game,'minji',3),'taeo',3);}
  if(q.id==='q3'){game=strengthen(game,'yuri',2);}
  if (q.id!=='rent') guide='objective';
  pendingLevel=level(game)>prior;
  save();hud();updateGuide();
  const event=game.story.updates.findLast(row=>row.id===questStoryId(q.id));
  if(event) showGlitch(event,()=>revealKey(q.card));else revealKey(q.card);
}

function showRentRumor() {
  say('rent-reversal',[rentCheckContent.reversal.rumor],()=>{
    const checked=confirmRentNotice(game);
    const newHabit=checked!==game;
    if (newHabit) { game=checked;save(); }
    setPanel({kind:'rent-notice',newHabit});
  });
}

function continueRentCheck() {
  const field=nextRentQuestion(game);
  if (field) setPanel({kind:'rent-question',field});
  else if (game.status.rent==='completed') setPanel({kind:'card',id:quests.rent.card});
  else finishQuest(quests.rent,quests.rent.target);
}

function answerRent(value) {
  if (panel.retry) {
    const {card,remaining}=panel.retry;
    const next=retryRentAnswer(game,panel.field,value);
    if (next===game) return;
    game=next;save();showRentRetry(card,remaining);
    return;
  }
  const next=answerRentQuestion(game,panel.field,value);
  if (next===game) return;
  game=next;save();continueRentCheck();
}

function showRentRetry(card, fields) {
  const [field,...remaining]=fields;
  setPanel(field ? {kind:'rent-question',field,retry:{card,remaining}} : card);
}

function meetLandlord(finish) {
  const advance=()=>{
    game={...game,story:{...game.story,landlordMet:true}};
    game=hearDiaryRumor(game,'d1_yuri_deposit');
    save();finish();
  };
  if(game.story.landlordMet||diaryPage(game,'d1_yuri_deposit').rumor||depthOf(game).presented.landlord){advance();return;}
  say('landlord-tutorial',[quests.q1.offer[0],diaryScenes.d1_yuri_deposit.rumor],advance);
}

function interactWith(id, questId) {
  if(id==='landlord'&&view==='inside')return;
  const goal=worldObjective(questId);
  if (goal?.target!==id) return;
  const close=closeTarget(questId);
  if (!close) {
    if (view!=='inside') beginWalk(destinationFor(id));
    return;
  }
  const q=goal.q;
  if(q.id.startsWith('c2_')) {chapterFlow.interact(id);return;}
  const coached=['desk','phone','door','orbit','npc','card'].includes(currentLesson(game)?.id);
  if(q.id==='q1'&&id==='landlord') {
    if(coached)tutorialMark('npc');
    if(!coached||!diaryEnabled(game))game=addCard(game,'jeonip');
    meetLandlord(()=>setPanel(!coached&&depthOf(game).presented.landlord?{kind:'quest',q}:{kind:'depth-present',npc:'landlord',q}));
    return;
  }
  if(q.id==='q1'&&id==='clerk'&&depthOf(game).presented.landlord&&!depthOf(game).papers) {
    setPanel({kind:'depth-papers',q,picked:[]});return;
  }
  if (game.status[q.id]!=='accepted') { offer(q);return; }
  if (q.id==='rent') {
    if (game.rentCheck.noticeRead) continueRentCheck();
    else say('rent-done',q.done,showRentRumor);
    return;
  }
  if (id==='prof'&&game.personal.department==='모름'&&!game.story.departmentAsked) {
    setPanel({kind:'department'});return;
  }
  if(id==='prof'&&q.id==='q4'&&depthOf(game).time>=3) {
    setPanel({kind:'depth-note',label:'학과 사무실',title:'오늘 면담은 끝났어요',line:'내일 아침이나 낮에 다시 들러요.'});return;
  }
  if(id==='prof'&&q.id==='q4'&&!depthOf(game).route) {setPanel({kind:'depth-route',from:'prof'});return;}
  if (goal.member) {
    say('party-recruit',q.party_lines[id],()=>{
      game=strengthen(recruit(game,id),id,1);save();hud();updateGuide();
      setPanel(game.party.length===q.party.length ? {kind:'party'} : null);
    });
    return;
  }
  say('quest-complete',choiceDialogue(game,q),()=>finishQuest(q,id));
}

function enter(id) {
  if (rideType()||nearbyDoor()?.id!==id) return;
  stopSafeTrip();running=false;
  outsideView=view;view='inside';place=id;walkPath=[];keyboard.clear();
  position.set(byPlace[id].doorX,0,byPlace[id].doorZ);
  sceneFor(id);angleSnap=true;priorNear='';save();hud();updateGuide();
  if (id===housingPlace(game.personal)&&!game.story.openingSeen) showOpening();
  else if(id===housingPlace(game.personal)&&game.story.charged&&game.mobility.helmetHook==='pending') {
    game={...game,mobility:{...game.mobility,helmetHook:'seen'}};
    save();showGlitch({id:'helmet'},()=>setPanel(null));
  }
  else if(id==='office')counterTicket('행정복지센터',()=>setPanel(null));
}

function counterTicket(title,finish,back) {
  setPanel({kind:'counter-ticket',title,finish,back,mandatory:true});
  const ticket=panel;
  openingTimer=setTimeout(()=>{if(panel===ticket)finish();},1350);
}

function leave(toStreet=false,animate=true) {
  if (view!=='inside') return;
  if(roomOpen) {
    const direct=toStreet===true||currentLesson(game)?.id==='door';
    if(direct&&animate&&!reduced.matches)exitTransition.start(getPersonalRoom(),camera);
    roomOpen=false;roomThird=false;roomTarget=null;roomActionArrival=null;angleSnap=true;hud();
    if(!direct) {
      if(place!==roomAt(game.personal)) {view=outsideView;place='';hud();}
      return;
    }
  }
  const origin=byPlace[place]??byPlace[roomAt(game.personal)];
  setWalkPosition(origin.doorX,origin.doorZ);
  player.root.rotation.y=origin.angle;
  place='';view=outsideView;angleSnap=true;priorNear='';
  if (view==='shoulder') shoulder=Math.PI;
  showMapIntro();tutorialMark('door');
  save();hud();updateGuide();
}

function toggleLook() {
  if(!game||panel||view==='inside'&&!roomOpen)return;
  const now=performance.now(),area=roomOpen?'room':'town';
  const paired=lastLookPress?.area===area&&now-lastLookPress.at<400;
  lastLookPress=paired?null:{area,at:now};
  orbitVelocity=tiltVelocity=0;angleSnap=true;
  if(roomOpen){
    roomThird=paired||!roomThird;
    roomFacing=0;roomTilt=defaultPitch;hud();
    feedback.announce(roomThird?'방 시점':'가까이','story',{hold:1450});return;
  }
  if(paired||view==='shoulder') {
    view='overhead';yaw=normalizeAngle(player.root.rotation.y+Math.PI);townTilt=defaultPitch;
  } else {
    view='shoulder';shoulder=player.root.rotation.y;shoulderTilt=null;
  }
  hud();
}

function getPersonalRoom() {
  const design=depthOf(game).room;
  const dorm=housingKind(game.personal)==='dorm';
  const roomChanged=design!==roomDraft||dorm!==roomDorm;
  if(roomChanged) {
    roommate?.root.traverse(node=>node.skeleton?.dispose());
    roomDraft=design;roomDorm=dorm;
    roomScene=personalRoom(design,cardsFor(game)[design.poster]?.t,{dorm});
    roommate=dorm?createNeighborhoodCast(roomScene,'yuri'):null;
    if(roommate) {
      roommate.root.position.set(.30,0,-.73);roommate.root.rotation.y=.07;
    }
  }
  if(!roomPlayer||roomPlayer.root.userData.roomProfile!==game.personal) {
    roomPlayer?.dispose();
    roomPlayer=createPlayerVisual(roomScene,game.personal,{mode:playerLook});
    roomPlayer.root.userData.roomProfile=game.personal;
  } else if(roomChanged)roomScene.add(roomPlayer.root);
  return roomScene;
}

function enterPersonalRoom() {
  if(!roomOpen) {
    if(view!=='inside')outsideView=view;
    roomOpen=true;view='inside';roomThird=true;
    roomIntroUntil=0;roomSelection=null;
    roomPosition.set(0,0,1.68);roomFacing=0;roomTilt=defaultPitch;roomTarget=null;angleSnap=true;roomNear='';
    walkPath=[];getPersonalRoom();save();hud();
  }
}

function closestRoomSpot() {
  return Object.entries(roomSpots).map(([id,[x,,z]])=>[id,Math.hypot(x-roomPosition.x,z-roomPosition.z)])
    .sort((a,b)=>a[1]-b[1]).find(([,distance])=>distance<.98)?.[0];
}

function walkRoom(delta,elapsed) {
  const amount=2.4*delta;
  const local=new T.Vector2(
    Number(keyboard.has('d')||keyboard.has('arrowright'))-Number(keyboard.has('a')||keyboard.has('arrowleft'))+stick.x,
    Number(keyboard.has('s')||keyboard.has('arrowdown'))-Number(keyboard.has('w')||keyboard.has('arrowup'))+stick.y);
  let walk=new T.Vector2();
  if(!panel&&local.lengthSq()>.01) {
    local.clampLength(0,1);
    const rotated=joystickOffset(local.x,local.y,roomFacing+(roomThird?roomYaw:.20));
    walk.set(rotated.x,rotated.z);roomTarget=null;roomActionArrival=null;
  } else if(!panel&&roomTarget) {
    walk.set(roomTarget.x-roomPosition.x,roomTarget.z-roomPosition.z);
    if(walk.length()<.08) {
      roomTarget=null;walk.set(0,0);
      roomNear=closestRoomSpot();
      const arrive=roomActionArrival;roomActionArrival=null;arrive?.();
    }
    else walk.clampLength(0,Math.min(1,walk.length()/Math.max(amount,.001)));
  }
  const previousX=roomPosition.x,previousZ=roomPosition.z;
  getPersonalRoom();
  const roomStep=(from,dx,dz)=>({x:T.MathUtils.clamp(from.x+dx,-1.93,1.93),z:T.MathUtils.clamp(from.z+dz,-1.07,2.13)});
  const people=roommate?[roommate.root.position]:[];
  const from={x:previousX,z:previousZ};
  const origin=panel?from:separateSpawn(from,people,(dx,dz)=>roomStep(from,dx,dz));
  const step=(dx,dz)=>roomStep(origin,dx,dz);
  const at=panel?origin:personalStep(origin,step(walk.x*amount,walk.y*amount),people,step);
  roomPosition.x=at.x;roomPosition.z=at.z;
  roomPlayer.root.visible=panel?.kind!=='depth-decor'&&panel?.entry!=='housing-roommate';
  roomPlayer.root.position.copy(roomPosition);
  const facing=walk.lengthSq()>.01?Math.atan2(walk.x,walk.y):(roomThird?.34:.22)+roomFacing;
  const turn=facing-roomPlayer.root.rotation.y;
  roomPlayer.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-delta*12));
  roomPlayer.animate(delta,elapsed,walk.lengthSq()>.01,false,null,{lift:roomThird?.16:.08});
  roommate?.animate(delta,elapsed,false,panel?.entry==='housing-roommate');
  const near=closestRoomSpot();
  if(near!==roomNear){roomNear=near;hud();}
  return Math.hypot(roomPosition.x-previousX,roomPosition.z-previousZ)>.0004;
}

function walkToRoomSpot(id,arrive) {
  const [x,,z]=roomSpots[id];
  roomTarget=new T.Vector3(x,0,z);roomActionArrival=arrive;
}

function useRoomAction(id) {
  if(!roomOpen||panel)return;
  if(id==='door'){leave(true);return;}
  if(id==='desk') {
    if(!game.story.charged) {
      walkToRoomSpot('desk',()=>depthAction('plug',''));
    } else if(available(game,'internet'))depthAction('pc','');
    else setPanel({kind:'phone',tab:'future',section:'search'});
    return;
  }
  if(!game.story.charged) {
    showStreetNotice('책상에 충전기가 있는지 먼저 볼까?','story');return;
  }
  if(id==='bed')walkToRoomSpot('bed',()=>setPanel({kind:'room-action',action:'bed'}));
  else if(id==='kitchen') {
    const next=advanceRoom(game,'rest');
    if(next!==game){game=next;save({quietFeedback:true});}
    feedback.announce('따뜻한 밥 한 끼를 먹었어요.','energy',{hint:'바쁜 날에도 끼니를 챙겨요.'});
  } else setPanel({kind:'room-action',action:id});
}

function roomLabels(scene,time) {
  const visible=roomOpen&&scene===roomScene&&!panel&&!exitTransition.active;
  roomActionLayer.hidden=!visible;
  if(!visible)return;
  const home=roomAt(game.personal);
  const seen=depthOf(game).roomHintsSeen??[];
  if(roomThird&&!seen.includes(home)) {
    roomIntroUntil=time+2000;
    game=depthPatch(game,{roomHintsSeen:[...seen,home]});save({quietFeedback:true});
  }
  if(roomSelection&&roomPosition.distanceToSquared(roomSelection.at)>.28**2)roomSelection=null;
  const near=Object.entries(roomActions)
    .map(([id,{anchor:[x,,z]}])=>[id,Math.hypot(roomPosition.x-x,roomPosition.z-z)])
    .sort((a,b)=>a[1]-b[1])[0];
  const active=roomSelection?.id??(roomThird&&near[1]<=1.5?near[0]:null);
  const introduction=roomThird&&time<roomIntroUntil;
  roomActionLayer.toggleAttribute('data-intro',introduction);
  const controls=[...roomActionLayer.children];
  const points=controls.flatMap(control=>{
    const id=control.dataset.roomAction;
    control.hidden=!roomThird&&id!=='door';
    if(control.hidden)return [];
    const expanded=introduction||id===active;
    if(control.hasAttribute('data-expanded')!==expanded||!control.hasAttribute('aria-expanded')) {
      control.toggleAttribute('data-expanded',expanded);
      control.setAttribute('aria-expanded',String(expanded));
    }
    projectedLabel.set(...roomActions[id].anchor).project(camera);
    const label=id==='desk'&&!game.story.charged?'충전기 찾기':roomActions[id].label;
    if(control.lastElementChild.textContent!==label) {
      control.lastElementChild.textContent=label;control.setAttribute('aria-label',label);
    }
    const x=(projectedLabel.x+1)*width/2,y=(1-projectedLabel.y)*height/2;
    return [roomThird?{control,x,y}:{control,x:width*.50,y:height-141}];
  });
  const occupied=[];
  for(const item of points.sort((a,b)=>a.y-b.y)) {
    const half=roomLabelWidths.get(item.control)??item.control.offsetWidth/2;
    const x=T.MathUtils.clamp(item.x,half+8,width-half-8);
    let y=T.MathUtils.clamp(item.y,158,height-(roomThird?205:141));
    while(occupied.some(other=>Math.abs(other.x-x)<other.half+half+5&&Math.abs(other.y-y)<45))y+=46;
    occupied.push({x,y,half});
    item.control.style.transform=`translate3d(${Math.round(x-half)}px,${Math.round(y-22)}px,0)`;
  }
}

function depthAction(action,value) {
  if(!game)return;
  if(action==='plug') {
    game={...game,story:{...game.story,openingSeen:true,charged:true}};save();hud();return;
  }
  if(depthQuestAction(action,value))return;
  if(action==='sleep'&&diaryEnabled(game)&&(!roomOpen||roomNear!=='bed')) {
    setPanel({kind:'depth-note',title:'오늘을 마치려면',line:'내 방 침대 쪽으로 걸어가서 하루를 끝내요.',back:panel});
    return;
  }
  if(action==='sleep'&&lastTrainDue(game)) {
    setPanel({kind:'housing-last-train',mandatory:true});return;
  }
  const room=depthOf(game).room;
  if(action==='decor'&&roomOpen) {roomCell=null;setPanel({kind:'depth-decor'});return;}
  if(action==='day') {setPanel({kind:'depth-day',back:panel});return;}
  if(['pc','internet','internet-app'].includes(action)) {
    const tab=action==='internet-app'&&['gaps','work','market','news','chat'].includes(value)?value:'gaps';
    game=readInternet(game,tab);save();
    setPanel({kind:'depth-internet',tab,pc:action==='pc'||!!panel?.pc,back:action==='internet'?panel:panel?.back});
    return;
  }
  if(panel?.kind==='depth-decor'&&action==='tray-tab') {
    roomCell=null;setPanel({...panel,tab:value,selected:null,placing:false,message:null});return;
  }
  if(panel?.kind==='depth-decor'&&action==='furniture') {
    if(!room.stock.includes(value)&&!room.items.some(item=>item.id===value))return;
    roomCell=null;setPanel({...panel,selected:value,placing:true,message:null});return;
  }
  if(panel?.kind==='depth-decor'&&action==='pick-furniture') {
    roomCell=null;setPanel({...panel,tab:'furniture',selected:value,placing:false,message:null});return;
  }
  const next=action==='sleep'?sleepThroughDiaryDay(game):advanceRoom(game,action==='market-buy'?'buy':action==='grid'?'place':action,
    action==='grid'?Number(value):value,panel?.selected);
  const changed=next!==game;
  if(changed){
    game=next;
    if(action==='sleep'){stampMorning();hud();updateGuide();}
    save();
  }
  const message=changed?'배치를 저장했어요.':'지금은 이 변경을 할 수 없어요.';
  if(action==='market-buy')setPanel({...panel,message:changed?'가구를 방으로 보냈어요.':message});
  else if(panel?.kind==='depth-decor') {
    const removed=changed&&action==='remove';
    setPanel({...panel,selected:removed?null:panel.selected,placing:!changed&&panel.placing,
      message:changed?action==='grid'?'가구를 놓았어요.':message:action==='grid'?'비어 있는 바닥 칸을 골라요.':message});
  }
  else if(['sleep','rest'].includes(action)) {
    if(panel?.kind==='depth-day')setPanel({...panel});
    else showStreetNotice(changed?(action==='sleep'?'다음 날 아침이에요.':'체력을 조금 회복했어요.'):'오늘은 침대에서 쉬어요.','story',2400);
  }
}

function depthQuestAction(action,value) {
  const d=depthOf(game);
  const body=(kind,extra)=>setPanel({kind:'depth-'+kind,...extra});
  switch(action) {
    case 'help':body('help',{back:panel});break;
    case 'tutorial-replay':startLessons(true);break;
    case 'mini-replay':
      game=depthPatch(game,{mini:[]});save();setPanel({...panel});break;
    case 'mini':
      game=acknowledgeMini(game,value);save();setPanel({...panel});break;
    case 'developer':if(showDeveloperTools)body('developer',{back:panel});break;
    case 'risk':if(panel?.kind==='depth-developer')body('risk',{back:panel});break;
    case 'grid-debug': {
      if(panel?.kind!=='depth-developer')break;
      const current=panel;
      const map=mapState(),target=map.selected??approaches.office;
      const origin=view==='inside'?approaches[place]??position:position;
      Promise.all([guidanceGrid(),guidancePlan(origin,target),import('./walking-grid-debug.mjs')]).then(([grid,route,debug])=>{
        if(panel!==current)return;
        body('grid-debug',{back:panel,target,origin:{x:origin.x,z:origin.z},path:route.path,complete:route.complete,grid,legend:debug.walkingGridLegend,
          draw:debug.drawWalkingGrid,routeTitle:map.title??byPlace[map.guide]?.title??byPlace.office.title});
      }).catch(()=>{if(panel===current)body('note',{title:'보행 격자',line:'지도를 불러오지 못했어요. 다시 눌러 주세요.',back:current});});
      break;
    }
    case 'rewind':rewindMorning();break;
    case 'log':body('log',{tab:'main',back:panel});tutorialMark('log');break;
    case 'log-tab':body('log',{tab:value,back:panel?.back});break;
    case 'diary-quest':openDiaryQuest(value);break;
    case 'diary-list':setPanel({kind:'phone',tab:'future',section:'diary',entry:value});break;
    case 'transport-card':openTransitCard(value);break;
    case 'route':body('route',{from:value,back:panel});break;
    case 'pick-route':
      if(careerRoutes[value]) {
        const from=panel?.from;
        const spineId=panel?.spineId;
        game=depthPatch(game,{route:value});save();hud();
        if(from==='diary')say('career-decision',quests.q4.done,()=>finishDiaryScene(spineId));
        else if(from==='prof'){setPanel(null);interactWith('prof');}
        else body('log',{tab:'main'});
      }
      break;
    case 'seek-main': {
      if(!game.chapterTwo)game=depthPatch(game,{side:null});
      setPanel(null);save();hud();
      const spot=worldObjective(undefined,true);
      if(spot&&closeTarget())interactWith(spot.target);
      else if(spot){guide='objective';updateGuide();setPanel({kind:'map'});}
      break;
    }
    case 'side': {
      if(value==='rent'&&!rentQuestAvailable(game)) {
        body('note',{title:'월세 이야기',line:'집주인과 전입신고 이야기부터 시작해요.'});break;
      }
      if(!['rent','q2','q3','q5'].includes(value)||game.status[value]==='completed')break;
      game=depthPatch(game,{side:value});
      if(game.status[value]==='locked')game={...game,status:{...game.status,[value]:'found'}};
      guide='objective';save();hud();updateGuide();setPanel({kind:'map'});
      break;
    }
    case 'offer-card':
      body('present',{npc:value,back:panel});break;
    case 'present': {
      const {npc,q,back,spineId}=panel;
      const lesson=currentLesson(game)?.id==='card';
      const {correct,ids}=cardHand(npc,game.brain.seed,lesson);
      if(value==='skip'&&lesson||value!=='skip'&&!ids.includes(value))break;
      if(value!=='skip'&&value!==correct) {
        const hand={...panel};
        const speaker=npc==='landlord'?'landlord':npc==='wage'?'taeo':'boss';
        const line={landlord:'그건 다른 서류예요. 주소 옮길 땐 어떤 카드였죠?',
          wage:'하하, 그 카드 말고 월급을 계산할 단서가 있어.',boss:'지금은 일을 시작하기 전에 쓸 서류 얘기예요.'}[npc];
        say('present-wrong',[[speaker,line]],()=>setPanel(hand),undefined,{back:hand});
        break;
      }
      if(value===correct)game=presentCard(game,npc,value,correct);
      save();
      if(npc==='landlord') {
        if(spineId) {
          if(value==='skip')finishDiaryScene(spineId,'missed');
          else say('present-diary',[['landlord','알겠어요. 그 서류부터 챙겨요.']],()=>finishDiaryScene(spineId));
          break;
        }
        if(value==='skip')game=depthPatch(game,{presented:{...d.presented,landlord:{id:null,positive:false}}});
        if(value!=='skip')tutorialMark('card');
        save();
        say('present-landlord',[['landlord',value===correct?'아, 보증금을 지키려는 거군요. 서류 챙겨 가요.':'창구에서 조건을 확인해 보고 와요.']],()=>{
          if(game.status.q1==='completed'||tutorialOf(game)?.practice||diaryEnabled(game)&&lesson)setPanel(null);
          else setPanel({kind:'quest',q});
        });
      } else if(value===correct&&npc==='boss')chapterFlow.action('contract','ask',back);
      else if(value===correct&&npc==='wage')chapterFlow.action('review-slip','',back);
      else if(value==='skip')setPanel(back);
      break;
    }
    case 'paper': {
      const picked=panel.picked.includes(value)?panel.picked.filter(id=>id!==value):[...panel.picked,value];
      body('papers',{...panel,picked});break;
    }
    case 'submit-papers': {
      const good=panel.picked.length===2&&['id','lease'].every(id=>panel.picked.includes(id));
      const q=panel.q;
      game=depthPatch(game,{papers:good?'ready':'helped'});
      if(!good)game=noteFailure(game,'민원 창구에서 서류를 한 번 더 확인했다.');
      save();
      say('office-papers',[['clerk',good?'필요한 서류를 챙겨 오셨네요.':'어떤 서류가 필요한지 먼저 같이 확인해요.']],()=>finishQuest(q,'clerk'));
      break;
    }
    case 'talk':case 'board':body(action);break;
    case 'clue': {
      const [id,key]=value.split(':');
      game=findClue(game,id,key);save();
      if(key==='talk') {
        const line=id==='rent'?rentCheckContent.reversal.rumor[1]:'문화패스는 나이랑 상관없다는 말도 있더라.';
        say('cafe-rumor',[['yuri',line]],()=>body('investigate',{investigation:id}));
      } else body('investigate',{investigation:id});
      break;
    }
    case 'investigate':
      if(investigations[value])body('investigate',{investigation:value,back:panel});break;
    case 'decide-rumor':
      game=decideRumor(game,panel.investigation,value);save();setPanel({...panel});break;
    case 'school-card': {
      if(!cardsFor(game)[value])break;
      game=addCard(game,value);save();setPanel({kind:'card',id:value,back:panel});break;
    }
    case 'national':
      if(value==='applied'||value==='missed') {
        game=depthPatch(game,{national:value});
        if(value==='missed')game=noteFailure(game,'국가장학금 1차를 놓쳐 일부 교내장학금 신청 기회도 지나갔다.');
        game=addCard(game,'national_scholarship');save();
        setPanel({kind:'card',id:'national_scholarship'});
      }
      break;
    case 'semester':body('semester',{back:panel});break;
    case 'college':body('college',{back:panel});break;
    case 'school-commute':case 'college-commute':
      if(action==='college-commute')game=addCard(game,'kus_work');
      chapterFlow.action('school-commute',action==='college-commute'?'work':'school',panel);break;
    case 'skip-vote':chapterFlow.action('skip-vote','',panel);break;
    case 'hidden': {
      const next=finishHidden(game,value);
      if(next!==game) {
        game=value==='shop'&&cardsFor(next).kus_special?addCard(next,'kus_special'):next;save();hud();
        body('note',{title:hiddenQuests[value].title,line:value==='shop'?'작은 영수증 덕분에 태오가 약속을 기억했어요.':'우산을 건네자 민지가 활짝 웃었어요.'});
      }
      break;
    }
    case 'friend': {
      const acted=spendTime(game,'friend-'+value);
      const next=finishFriend(acted,value);
      if(next!==acted) {
        game=next;save();
        const memory={yuri:'본가에서도 내 얘기 좀 들어줬으면 좋겠어.',taeo:'돈 얘기를 솔직히 하니까 마음이 좀 편해.',minji:'새벽에 찍은 사진, 다음에 너한테 제일 먼저 보여 줄게.'};
        say('friend-memory',[[value,memory[value]]],()=>body('log',{tab:'friends'}));
      }
      break;
    }
    default:return false;
  }
  return true;
}

function campusAction(action,value) {
  const show=(kind,message)=>setPanel({kind:'campus-'+kind,message,back:action==='board'?null:panel?.kind==='campus-board'?panel:panel?.back});
  if(action==='clues') {setPanel({kind:'depth-board',back:panel});return;}
  if(action==='chatter') {say('campus-chatter',[['career',historyLine(game)]],()=>show('board'));return;}
  const map={join:['join','fair'],attend:['attend','fair'],'society-study':['society','society'],'date-start':['dating','dating'],
    topic:['topic','dating'],'festival-do':['festival','festival'],'festival-mark':['festival','festival'],overlook:['overlook','overlook']};
  if(action==='festival-mark'&&value!=='☆'){show('festival-play','다른 모양을 골라 봐요.');return;}
  const operation=map[action];
  if(!operation) {show(action);return;}
  const result=applyCampusAction(game,operation[0],action==='festival-mark'?'stamp':value);
  const changed=result!==game;
  if(changed){game=result;save();hud();}
  show(operation[1],action==='society-study'?changed?'준비한 내용이 수첩에 남았어요.':'오늘 남은 시간이나 체력을 확인해요.':undefined);
}

function beginWalk(to) {
  if (view==='inside'||rideType()==='bus'||!to) return;
  if(safeTrip?.manual)stopSafeTrip();
  cancelMount();
  walkPath=manualTapRoute(to);
}

function manualTapRoute(to) {
  if (rideType()==='scooter'&&streetAt(position.x,position.z).ride&&streetAt(to.x,to.z).ride) {
    const lane=scooterRoute(position,to);
    if (lane.length) return lane;
  }
  return walkingRoute(position,to);
}

function stopSafeTrip() {
  if(!safeTrip)return;
  safeTrip=null;
  guideCrossing.visible=false;
  priorNear='';
  routeButton(false);
  $('#follow-speed').hidden=true;
  if(view!=='inside')$('#hint').textContent=statusLine();
}

function markGuideCrossing(id) {
  const crossing=crossings[id];
  // The game-only crossing cues appear on the active trip. The map's
  // permanent road markings stay tied to the mapped OSM crossing points.
  guideCrossing.visible=Boolean(crossing?.simulated);
  if(!guideCrossing.visible)return;
  const [x,z]=crossing.center;
  guideCrossing.position.set(x,groundHeight(x,z)+.105,z);
  guideCrossing.rotation.y=-Math.atan2(crossing.axis[1],crossing.axis[0]);
  for(const [i,stripe] of guideCrossing.children.entries()) {
    stripe.position.x=(i-3)*crossing.length/9;
    stripe.scale.set(crossing.length/18,crossing.halfWidth*1.5,1);
  }
}

function showGuidanceOptions(target,path=[],reason='gap',walkAvailable=false) {
  setPanel({kind:'guidance-alternative',target,partialPath:path,reason,walkAvailable,back:{kind:'map'}});
}

function startMapGuidance() {
  if(!guideTarget(guide,worldObjective(undefined,true)).selected)guide=recommendedGuide();
  const {selected,exitAndWalk,plan,needsCenter}=mapState(true);
  if(needsCenter){showGuidanceOptions(selected,[],'center');return;}
  if(!selected) {
    if(panel?.kind!=='map')setPanel({kind:'map'});
    const first=sheet.querySelector('[data-action="map-places"]');
    first?.focus();
    return;
  }
  setPanel(null);
  if(exitAndWalk) {
    const origin=approaches[place];
    if(roomOpen)leave();
    if(view==='inside')leave();
    if(origin&&view!=='inside')setWalkPosition(origin.x,origin.z);
  }
  startSafeTrip(selected,plan,true);
}

function returnToTown() {
  const target=panel?.target??mapState().selected;
  setPanel(null);
  if(roomOpen)leave();
  if(view==='inside')leave();
  stopSafeTrip();walkPath=[];guidanceConnection=null;
  setWalkPosition(approaches.station.x,approaches.station.z);
  angleSnap=true;priorNear='';save();hud();updateGuide();
  if(target)startSafeTrip(target);
  else setPanel({kind:'map'});
}

function startSafeTrip(target,savedPlan=null,askLongTrip=false) {
  if(!target||view==='inside')return false;
  if(rideType()==='bus') {
    busExitTarget=target;
    hud();
    return true;
  }
  const origin=walkingOrigin(position);
  if(!origin){showGuidanceOptions(target,[],'center');return false;}
  const mode=rideType()??'walk';
  if(mode==='scooter'&&!canGuideScooter(game.mobility.ride,game.personal.license)) {
    showGuidanceOptions(target,[],'scooter');
    return false;
  }
  if(!savedPlan) {
    const pending={kind:'guidance-loading',back:{kind:'map'}};
    setPanel(pending);
    guidancePlan(origin.point,target,mode).then(plan=>{
      if(panel!==pending)return;
      setPanel(null);startSafeTrip(target,plan,askLongTrip);
    }).catch(()=>{if(panel===pending)showGuidanceOptions(target,[],'loading');});
    return false;
  }
  if(askLongTrip&&!chapterOneLocked(game)&&mode==='walk'&&!transitOf(game).skipLongTripPrompt) {
    const distance=guidanceDistance(origin.point,target,savedPlan);
    if(distance>=longGuidanceDistance) {
      const arrival=walkingOrigin(target);
      const bus=ridePlan(game,target,origin.point,'bus',{direct:true});
      if(!arrival)bus.missing='이 장소에는 버스로 바로 도착할 수 없어요.';
      setPanel({kind:'guidance-long-trip',target,plan:savedPlan,distance,bus,arrival,back:{kind:'map'}});
      return false;
    }
  }
  cancelMount();stopSafeTrip();walkPath=[];
  if(origin.snapped) {
    setWalkPosition(origin.point.x,origin.point.z);
    angleSnap=true;save();
  }
  const {path,complete}=savedPlan;
  if(!complete) {
    showGuidanceOptions(target,path);
    return false;
  }
  followSafePath(path,target);
  return true;
}

function followSafePath(route,target=null,partial=false,manual=false) {
  walkPath=[];crossingOffer=[];
  const start={x:position.x,z:position.z};
  safeTrip={target,start,anchor:start,path:route.slice(),partial,manual,speed:target?.settlement?1:1.5,crossing:null,waiting:false};
  roadSeconds=0;roadTicket=null;priorNear='';running=false;
  hud();updateGuide();
}

function chooseLongTrip(mode) {
  const {target,plan,bus,arrival}=panel;
  const remember=sheet.querySelector('#long-trip-remember').checked;
  if(mode==='walk') {
    if(remember){game=setLongTripPrompt(game,false);save();}
    setPanel(null);startSafeTrip(target,plan);
  } else if(mode==='bus'&&arrival) {
    const next=spendQuickRide(game,bus,'bus');
    if(next===game)return;
    game=remember?setLongTripPrompt(next,false):next;
    arriveAtGuidedPlace(arrival.point);
    showStreetNotice('버스로 도착했어요.','story',2400);
  }
}

function arriveAtGuidedPlace(target) {
  const arrival=walkingOrigin(target);
  if(!arrival)return false;
  if(target.settlement) {
    const ids=roadSpotsForLeg[settlementOf(game)?.phase];
    if(ids){game=queueRoadSpots(game,ids);hideRoadOffer();}
  }
  setPanel(null);guidanceConnection=null;cancelMount();stopSafeTrip();walkPath=[];
  if(view==='inside')leave(true,false);
  if(rideType()==='scooter')returnCurrentScooter();
  if(rideType()==='bike')game=parkRental(game,position,player.root.rotation.y);
  setWalkPosition(arrival.point.x,arrival.point.z);
  routeCache=null;angleSnap=true;priorNear='';
  save();hud();updateGuide();
  return true;
}

function guideAlternative(mode) {
  const {target,partialPath}=panel;
  if(mode==='retry'&&target){setPanel(null);startSafeTrip(target);return;}
  if(mode==='partial'&&target&&partialPath?.length) {
    setPanel(null);
    followSafePath(partialPath,target,true);
    return;
  }
  if(!target||!['walk','bus','bike'].includes(mode))return;
  setPanel(null);guidanceConnection=null;
  if(rideType()==='scooter')returnCurrentScooter();
  followAlternative(mode,target);
}

async function followAlternative(mode,target) {
  if(mode==='walk') {startSafeTrip(target);return;}
  if(mode==='bike'&&game.mobility.parked?.bike) {
    showStreetNotice('세워 둔 어울링으로 돌아가 다시 타요.','story',3500);hud();
    return;
  }
  const sites=mode==='bus'?busStops:bicycleStations;
  const pick=location=>sites.toSorted((a,b)=>where(a,location.x,location.z)-where(b,location.x,location.z));
  const ends=pick(target).slice(0,3);
  const pending={kind:'guidance-loading',back:{kind:'map'}};
  setPanel(pending);
  try {
    for(const from of pick(position).slice(0,3)) {
      const route=await guidancePlan(position,from);
      if(panel!==pending)return;
      if(!route.complete&&where(from,position.x,position.z)>=1.15)continue;
      for(const to of ends) {
        if(from.id===to.id||mode==='bus'&&!busRoute(from.id,to.id).length)continue;
        if(!(await guidancePlan(to,target)).complete||mode==='bike'&&!(await guidancePlan(from,to,'bike')).complete)continue;
        if(panel!==pending)return;
        guidanceConnection={mode,target,from,to};
        guide=mode+':'+from.id;
        setPanel(null);
        if(route.complete&&route.path.length)startSafeTrip(from,route);
        else {hud();updateGuide();}
        showStreetNotice(mode==='bus'?'정류장에서 '+to.label+' 방향 버스를 타요.':'대여소에서 어울링을 빌려요.','story',3600);
        return;
      }
    }
    const walking=await guidancePlan(position,target);
    if(panel===pending)showGuidanceOptions(target,walking.complete?[]:walking.path,'transit',walking.complete);
  } catch {
    if(panel===pending)showGuidanceOptions(target,[],'loading');
  }
}

function finishGuidanceConnection(mode,id) {
  if(guidanceConnection?.mode!==mode||guidanceConnection.to.id!==id)return;
  const {target}=guidanceConnection;
  guidanceConnection=null;
  startSafeTrip(target);
}

function safeWaypoint() {
  const session=safeTrip;
  if(!session)return null;
  while(session.path.length) {
    const [first,following]=session.path;
    const distance=where(first,position.x,position.z),close=distance<.002;
    // A crowded crossing can leave the avatar just beside a sampled grid point.
    const around=!session.manual&&(distance<.16||besidePerson(first))&&(following?
      first.motion==='foot'&&following.motion==='foot'&&
        !terrainStep(position.x,position.z,following.x-position.x,following.z-position.z).blocked:
      first.crossing===null&&besidePerson(first));
    if(!close&&!around)break;
    session.anchor=session.path.shift();
  }
  const next=session.path[0];
  if(!next) {
    stopSafeTrip();hud();
    if(session.partial)showGuidanceOptions(session.target,[],'arrived');
    return null;
  }
  if(next.crossing!==session.crossing) {
    session.crossing=next.crossing;
    markGuideCrossing(next.crossing);
    session.crossingAt=guidanceTime;
    session.waiting=session.manual&&next.crossing!==null;
    hud();
  }
  if(session.waiting) {
    if(crossingWait(session.crossing,guidanceTime,session.crossingAt)||blockedCrossings.has(session.crossing))return null;
    session.waiting=false;hud();
  }
  return next;
}

function replanDetour(session) {
  const {target}=session;
  const start={x:position.x,z:position.z};
  session.replanning=true;
  const fail=path=>{
    stopSafeTrip();
    showGuidanceOptions(target,path);
  };
  guidancePlan(start,target,rideType()??'walk').then(plan=>{
    session.replanning=false;
    if(safeTrip!==session)return;
    if(offGuidedRoute(position,start,plan.path)||!plan.path.length&&where(start,position.x,position.z)>=10*osm.scale) {
      replanDetour(session);
      return;
    }
    if(!plan.complete){fail(plan.path);return;}
    Object.assign(session,{start,anchor:start,path:plan.path.slice(),crossing:null,waiting:false,retries:0,partial:false});
    guideCrossing.visible=false;
    hud();updateGuide();
    showStreetNotice('현재 위치에서 길을 다시 찾았어요','story');
  },()=>{
    session.replanning=false;
    if(safeTrip===session)fail([]);
  });
}

function replanBlockedWalk(session) {
  const {target,speed,retries=0}=session;
  if(!target||session.manual||rideType()||retries>=2) {
    stopSafeTrip();
    if(target)showGuidanceOptions(target,[],'loading');
    hud();return;
  }
  stopSafeTrip();
  const pending={kind:'guidance-loading',back:chapterOneLocked(game)?null:{kind:'map'}};
  const origin={x:position.x,z:position.z};
  setPanel(pending);
  guidancePlan(origin,target).then(plan=>{
    if(panel!==pending)return;
    if(plan.complete) {
      setPanel(null);followSafePath(plan.path,target);safeTrip.speed=speed;safeTrip.retries=retries+1;
    } else showGuidanceOptions(target,plan.path);
  }).catch(()=>{if(panel===pending)showGuidanceOptions(target,[],'loading');});
}

function cancelMount() {
  if (!pendingMount) return;
  pendingMount=null;walkPath=[];hud();
}

function tableActive() {
  const date=game?.depth?.campus?.dating;
  return panel?.kind==='campus-dating'&&date&&!date.skipped;
}

function orbitMode() {
  if(panel||exitTransition.active||rideType()==='bus')return null;
  if(roomOpen)return roomThird?'room':'near-room';
  return view==='inside'?null:view;
}

function orbitTurn(mode) {
  return mode==='shoulder'?shoulder:mode==='overhead'?yaw:roomFacing;
}

function setOrbitTurn(mode,turn) {
  const angle=normalizeAngle(turn);
  if(mode==='shoulder')shoulder=angle;
  else if(mode==='overhead')yaw=angle;
  else roomFacing=angle;
}

function orbitTilt(mode) {
  if(mode==='room')return roomTilt;
  if(mode==='shoulder')return shoulderTilt??townPitchRange[0];
  return townTilt??cameraPitch(zoomShown);
}

function setOrbitTilt(mode,pitch) {
  if(mode==='room')roomTilt=pitch;
  else if(mode==='shoulder')shoulderTilt=pitch;
  else townTilt=pitch;
}

function cameraBlocked(x,y,z) {
  return y<groundHeight(x,z)+.28||cameraInsideBuilding(x,y,z);
}

function keepOutdoorEyeClear() {
  const {x,y,z}=camera.position;
  if(!cameraBlocked(x,y,z))return;
  eyeArm.subVectors(camera.position,focus);
  const distance=eyeArm.length();
  if(distance>.001) {
    eyeArm.multiplyScalar(1/distance);
    const safe=clearOrbitDistance(distance,at=>cameraBlocked(focus.x+eyeArm.x*at,focus.y+eyeArm.y*at,focus.z+eyeArm.z*at));
    if(safe!==null){camera.position.copy(focus).addScaledVector(eyeArm,safe);return;}
  }
  camera.position.y=Math.max(camera.position.y,groundHeight(x,z)+.3);
  while(cameraInsideBuilding(x,camera.position.y,z))camera.position.y+=.65;
}

function faceCamera(delta) {
  const previousFov=camera.fov;
  const approaching=heroDetail&&!roomOpen&&view==='overhead'&&!panel&&!rideType()&&settlementActive(game);
  const distanceToVilla=approaching?Math.hypot(position.x-contractEntry.x,position.z-contractEntry.z):Infinity;
  const approach=1-T.MathUtils.smoothstep(distanceToVilla,3,8);
  haedeunApproach=reduced.matches?0:T.MathUtils.damp(haedeunApproach,approach,2.5,delta);
  if(view==='shoulder'||zoom>=1.5)player.detail?.();
  zoomShown=reduced.matches?zoom:T.MathUtils.damp(zoomShown,zoom,8,delta);
  const mode=orbitMode();
  if(!mode||reduced.matches)orbitVelocity=tiltVelocity=0;
  else {
    if(orbitVelocity) {
      const next=coastOrbit({turn:orbitTurn(mode),velocity:orbitVelocity},delta);
      setOrbitTurn(mode,next.turn);orbitVelocity=next.velocity;
    }
    if(tiltVelocity&&mode!=='near-room') {
      const next=coastTilt(orbitTilt(mode),tiltVelocity,delta,mode==='room'?roomPitchRange:townPitchRange);
      setOrbitTilt(mode,next.pitch);tiltVelocity=next.velocity;
    }
  }
  const lens=panel?.kind==='diary-lens'&&lensLocation(game,panel.id);
  const stoppingCar=panel?.kind==='patrol'&&enforcement&&patrols.find(unit=>unit.spec.id===enforcement.id)?.pose;
  let followPositionOnly=false,preventCameraClip=false,trackPlayer=false;
  if(roomOpen&&panel?.entry==='housing-roommate'&&roommate) {
    const woke=reduced.matches||!panel.wakeAt?1:Math.min(1,(performance.now()-panel.wakeAt)/650);
    eye.set(-.33,.99+.4*woke,1.86);aim.set(.29,1.23,-.73);
    camera.fov=52;
  } else if(lens?.anchor&&!lens.indoor&&view!=='inside') {
    const [x,z]=lens.anchor;
    const [eyeX,eyeZ]=panel.vantage??[lens.x,lens.z];
    eye.set(eyeX,2.05,eyeZ);
    aim.set(x,1.72,z);
    camera.fov=48;
  } else if(stoppingCar&&view!=='inside'&&where(stoppingCar,position.x,position.z)<8) {
    const sx=Math.sin(yaw),cz=Math.cos(yaw);
    aim.set(stoppingCar.x*.7+position.x*.3+sx*1.15,position.y+.1,stoppingCar.z*.7+position.z*.3+cz*1.15);
    eye.set(aim.x+sx*6.4,aim.y+6.1,aim.z+cz*6.4);
    camera.fov=44;
  } else if(tableActive()) {
    eye.set(.29,3.84,5.68);
    aim.set(0,.83,1.00);
    camera.fov=Math.max(54,Math.min(75,61*.47/camera.aspect));
  } else if(roomOpen&&panel?.kind==='depth-decor') {
    eye.set(.33,4.40,5.02);aim.set(0,.30,.72);
    camera.fov=Math.max(55,Math.min(91,75*.46/camera.aspect));
  } else if(roomOpen&&roomThird) {
    const bearing=roomYaw+roomFacing,flat=roomOrbitRadius*Math.cos(roomTilt);
    aim.set(-.20,.31,.31);
    eye.set(aim.x+Math.sin(bearing)*flat,aim.y+Math.sin(roomTilt)*roomOrbitRadius,aim.z+Math.cos(bearing)*flat);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.45,.435/camera.aspect)));
    followPositionOnly=true;
  } else if(roomOpen) {
    const bearing=roomFacing+.20,height=roomPlayer.height;
    eye.set(roomPosition.x+Math.sin(bearing)*1.23,height*.92,roomPosition.z+Math.cos(bearing)*1.23);
    aim.set(roomPosition.x,height*.76,roomPosition.z);
    camera.fov=50;
  } else if (view==='inside'&&place==='cafe') {
    eye.set(0,1.71,3.30);aim.set(.20,1.30,-1.32);camera.fov=69;
  } else if (view==='inside') {
    const active=closeTarget();const at=active?.point.at;
    const ticket=panel?.kind==='counter-ticket'&&place==='office';
    eye.set(0,1.62,ticket?3.35:2.68);
    aim.set(ticket?points.clerk.at[0]:(at ? at[0]*.60 : .05),1.41,-1.59);
    camera.fov=66;
  } else if (rideType()==='bus') {
    if(panel?.kind==='bus-window') {
      const heading=mobilityProps.bus.rotation.y,dx=Math.cos(heading),dz=-Math.sin(heading);
      eye.set(position.x+dx*.61,position.y+2.23,position.z+dz*.61);
      aim.set(eye.x+dx*5+Math.sin(heading)*7.3,position.y+1.39,eye.z+dz*5+Math.cos(heading)*7.3);
      camera.fov=65;
    } else {
      aim.copy(position);aim.y+=.42;aim.z-=1.0;
      eye.set(position.x-3.8,position.y+17.9,position.z+9.3);
      camera.fov=43;
    }
  } else if (view==='shoulder') {
    direction.set(Math.sin(shoulder),0,Math.cos(shoulder));
    eye.copy(position).addScaledVector(direction,-3.98/Math.sqrt(zoomShown));
    eye.x-=direction.z*.76;eye.z+=direction.x*.76;eye.y=1.68+position.y;
    aim.copy(position).addScaledVector(direction,4.38);aim.y=1.44+position.y;
    if(shoulderTilt!==null) {
      const dx=eye.x-aim.x,dz=eye.z-aim.z,radius=Math.hypot(dx,dz),flat=Math.cos(shoulderTilt);
      eye.set(aim.x+dx*flat,aim.y+radius*Math.sin(shoulderTilt),aim.z+dz*flat);
    }
    camera.fov=53;
    followPositionOnly=preventCameraClip=trackPlayer=true;
  } else {
    const overviewWidth=Math.max(0,1-zoomShown);
    const pitch=Math.max(townPitchRange[0],orbitTilt('overhead')-T.MathUtils.degToRad(5)*haedeunApproach);
    const range=15.9*(1+overviewWidth*.35)*(1-.10*haedeunApproach)/zoomShown,flat=range*Math.cos(pitch);
    const sx=Math.sin(yaw),cz=Math.cos(yaw);
    aim.set(position.x-sx*1.85/zoomShown,position.y+.74,position.z-cz*1.85/zoomShown);
    eye.set(aim.x+sx*flat,aim.y+range*Math.sin(pitch),aim.z+cz*flat);
    camera.fov=42+overviewWidth*41;
    followPositionOnly=preventCameraClip=trackPlayer=true;
  }
  const followRate=followPositionOnly?10:7;
  const ease=angleSnap||reduced.matches?1:1-Math.exp(-delta*followRate);
  if(trackPlayer&&!angleSnap)easeCameraFollow(focus,aim,followVelocity,delta,reduced.matches);
  else {
    focus.lerp(aim,ease);
    followVelocity.set(0,0,0);
  }
  // Translate the eye and target together so walking cannot turn the camera.
  if(followPositionOnly)camera.position.copy(eye).sub(aim).add(focus);
  else camera.position.lerp(eye,ease);
  if(preventCameraClip)keepOutdoorEyeClear();
  if(roomOpen)roomScene?.userData.cutaway(roomThird&&panel?.kind!=='depth-decor'?camera.position:null);
  camera.lookAt(focus);
  if(camera.fov!==previousFov)camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  let lift=0;
  if(thoughtOpen&&!panel&&(roomOpen||view!=='inside')) {
    thoughtProjection.copy(roomOpen?roomPosition:position).project(camera);
    const bottom=(1-thoughtProjection.y)*height/2+thoughtShift;
    if(thoughtProjection.z<1&&Math.abs(thoughtProjection.x)<.93)lift=Math.max(0,Math.min(height*.22,bottom+16-thoughtTop));
  }
  const offset=Math.round(lift>thoughtShift||angleSnap||reduced.matches?lift:T.MathUtils.damp(thoughtShift,lift,17,delta));
  if(offset!==thoughtShift||camera.view?.fullWidth!==width||camera.view?.fullHeight!==height) {
    thoughtShift=offset;
    if(offset)camera.setViewOffset(width,height,0,offset,width,height);
    else if(camera.view?.enabled)camera.clearViewOffset();
  }
  angleSnap=false;
}

function stride(delta) {
  if (view==='inside'||panel||impact||exitTransition.active||rideType()==='bus') return false;
  let dx=Number(keyboard.has('d')||keyboard.has('arrowright'))-Number(keyboard.has('a')||keyboard.has('arrowleft'));
  let dz=Number(keyboard.has('s')||keyboard.has('arrowdown'))-Number(keyboard.has('w')||keyboard.has('arrowup'));
  const angle=view==='shoulder' ? shoulder+Math.PI : yaw;
  if (stick.lengthSq()>.012) {
    const movement=joystickOffset(stick.x,stick.y,angle);
    dx+=movement.x;dz+=movement.z;
  }
  const riding=rideType()==='scooter',bike=rideType()==='bike';
  const manual=Boolean(dx||dz);
  if(manual&&safeTrip?.manual){stopSafeTrip();hud();}
  while(walkPath.length&&(where(walkPath[0],position.x,position.z)<.08||walkPath.length===1&&besidePerson(walkPath[0])))walkPath.shift();
  const detour=manual||walkPath.length>0;
  const trip=safeTrip;
  if(trip?.target&&!trip.manual&&!trip.replanning&&offGuidedRoute(position,trip.anchor,trip.path))replanDetour(trip);
  const waypoint=detour||trip?.replanning?null:safeWaypoint();
  if(detour)safeThisFrame=false;
  if(!detour&&safeTrip&&!waypoint) {
    scooterPushing=riding;bikePushing=bike;
    return false;
  }
  const ground=riding?surfaceUnder(position.x,position.z):null;
  const pushing=at=>!at.ride&&at.type!=='crossing';
  scooterPushing=riding&&!!waypoint&&waypoint.motion!=='ride';
  bikePushing=bike&&(waypoint?waypoint.motion!=='ride':pushing(streetAt(position.x,position.z)));
  const guideSpeed=waypoint&&!safeTrip.manual?safeTrip.speed:1;
  const pace=riding&&!scooterPushing?scooterTravelMultiplier(guideSpeed,slowsScooter(ground)):
    guideSpeed*(riding||bikePushing?1:bike?bicycleSpeedMultiplier:running?runSpeedMultiplier:1);
  const speed=walkSpeed*delta*pace;
  if (manual) {
    cancelMount();
    walkPath=[];
    const magnitude=Math.max(Math.hypot(dx,dz),1);dx*=speed/magnitude;dz*=speed/magnitude;
  } else if(waypoint) {
    dx=waypoint.x-position.x;dz=waypoint.z-position.z;
    const scale=Math.min(1,speed/Math.hypot(dx,dz));dx*=scale;dz*=scale;
  } else if (walkPath.length) {
    const next=walkPath[0];dx=next.x-position.x;dz=next.z-position.z;
    const scale=Math.min(1,speed/Math.hypot(dx,dz));dx*=scale;dz*=scale;
  }
  if (pendingMount&&!walkPath.length) mountScooter(pendingMount.helmet);
  if(!dx&&!dz)return false;
  if(bike&&!waypoint&&!bikePushing&&pushing(streetAt(position.x+dx,position.z+dz))) {
    bikePushing=true;dx/=bicycleSpeedMultiplier;dz/=bicycleSpeedMultiplier;
  }
  const from=position;
  const step=(x,z)=>terrainStep(from.x,from.z,x,z);
  const next=step(dx,dz);
  const bump=riding&&!waypoint&&scooterSurface([from.x,from.z],[next.x,next.z])==='sidewalk'&&
    residentContact([from.x,from.z],[next.x,next.z],characterGap+.035);
  const {x,z,blocked}=personalStep(from,next,streetPeople,step,!bump);
  const moved=Math.hypot(x-position.x,z-position.z);
  if(waypoint&&next.blocked&&moved<.002) {
    replanBlockedWalk(safeTrip);
    return false;
  }
  moveBlock ||= blocked;
  if (moved>.0001||(riding&&(dx||dz))) {
    const facing=riding ? Math.atan2(dx,dz) : Math.atan2(x-position.x,z-position.z);
    const previous=player.root.rotation.y;
    player.root.rotation.y=previous+Math.atan2(Math.sin(facing-previous),Math.cos(facing-previous))*Math.min(delta*14,1);
    if (view==='shoulder') shoulder+=Math.atan2(Math.sin(facing-shoulder),Math.cos(facing-shoulder))*Math.min(delta*2.8,1);
  }
  if (moved>.0001) {
    const start=[position.x,position.z];
    position.set(x,groundHeight(x,z),z);
    groundEffects.pass(position,moved,ground??surfaceUnder(...start),riding&&!scooterPushing,audio,!reduced.matches);
    if (riding) {
      const type=scooterSurface(start,[x,z]);
      game.mobility.ride.distance+=moved;
      if(!waypoint&&(type==='sidewalk'||type==='crossing')) game.mobility.ride.unsafe=true;
      if(!bump&&!waypoint)checkPatrol(type);
    }
    else if(bike) {
      game.mobility.ride.distance+=moved;
      if(bikePushing)meters+=moved;
    } else {
      meters+=moved;
      if(running) {
        runDistance+=moved;
        if(runDistance>=4.5) {
          const energy=Math.max(0,depthOf(game).energy-1);
          game=depthPatch(game,{energy});runDistance-=4.5;
          if(!energy){running=false;hud();}
        }
      }
    }
  }
  if(bump) {game=scooterContact(game);save();hud();setPanel({kind:'incident'});}
  return moved>.0001;
}

function settlementWalkingLane() {
  if(!safeTrip?.target?.settlement||!safeTrip.path.length)return [];
  const points=[[position.x,position.z]];
  let remaining=6;
  for(const step of safeTrip.path) {
    const [x,z]=points.at(-1);
    const distance=where(step,x,z);
    if(distance<=.001)continue;
    if(distance>=remaining) {
      points.push([x+(step.x-x)*remaining/distance,z+(step.z-z)*remaining/distance]);
      break;
    }
    points.push([step.x,step.z]);remaining-=distance;
  }
  return points.slice(1).map((to,index)=>[points[index],to]);
}

function occupiesStoryLane(lane,person) {
  if(!lane.length||!person||where(person,position.x,position.z)>7)return false;
  const at=[person.x,person.z];
  return lane.some(([from,to])=>{
    const projected=onSegment(at,from,to).point;
    return Math.hypot(at[0]-projected[0],at[1]-projected[1])<characterGap+.18;
  });
}

function nearbyPeople(lane) {
  const actors=[...avatars.values()].map(model=>model.root).filter(actor=>actor.parent===street&&actor.visible).map(actor=>actor.position);
  for(const person of ambient)if(person.visible&&person.track?.pose&&!occupiesStoryLane(lane,person.track.pose))actors.push(person.track.pose);
  for(const patrol of patrols)if(patrol.spec.kind==='foot')actors.push(patrol.pose);
  actors.push(busGrandma.root.position);
  return actors.filter(person=>where(person,position.x,position.z)<2.8&&
    Math.abs(groundHeight(person.x,person.z)-position.y)<.35);
}

function besidePerson(target) {
  return where(target,position.x,position.z)<characterGap+.12&&streetPeople.some(person=>where(person,target.x,target.z)<characterGap);
}

function faceSpeaker() {
  const speaker=panel?.kind==='dialogue'&&panel.lines[panel.index][0];
  const interior=view==='inside'&&!roomOpen;
  const model=speaker&&(roomOpen?(speaker==='yuri'?roommate:null):place==='cafe'&&speaker==='yuri'?cafeYuri:avatars.get(speaker));
  const actor=model?.root;
  const here=roomOpen?roomPosition:interior?camera.position:position;
  const scene=roomOpen?roomScene:interior?interiors.get(place):street;
  const local=actor&&actor.parent===scene&&actor.visible&&(interior||where(actor.position,here.x,here.z)<3);
  const target=local?actor:null;
  if(facingNpc?.actor!==target) {
    if(facingNpc)facingNpc.actor.rotation.y=facingNpc.yaw;
    facingNpc=target?{actor:target,yaw:target.rotation.y}:null;
  }
  if(!target)return;
  const heading=Math.atan2(target.position.x-here.x,target.position.z-here.z);
  if(!interior)(roomOpen?roomPlayer:player).root.rotation.y=heading;
  target.rotation.y=heading+Math.PI;
}

function updateNearbyActions() {
  if(settlementActive(game)) {
    const next=settlementNear()?'story-npc':'story-walk';
    if(next!==priorNear){priorNear=next;hud();}
    return;
  }
  const [leadKind,leadId,leadStep]=guide.split(':');
  const rental=nearestRentalSite(rideType(),position);
  const spot=[closeTarget()?.target,nearbyDoor()?.id,nearbyRental('scooter')?.id,nearSite(busStops)?.id,nearbyRental('bike')?.id,
    rental?.near&&rental.site.id,...nearParked().map(([type])=>type),
    leadKind==='diary'&&nearDiaryScene(leadId,leadStep),leadKind==='lens'&&nearDiaryLens(leadId),localDiaryRumor(),hasLocalRumor()].join('/');
  if (spot!==priorNear) {priorNear=spot;hud();}
}

function pedestrianTraffic(delta,lane) {
  const officers=patrols.filter(patrol=>patrol.spec.kind==='foot').map(patrol=>patrol.pose);
  const goal=settlementGoal();
  const fixed=[...permanentStreet,...officers,...(goal?[goal]:[])];
  for (const [index,person] of ambient.entries()) {
    person.visible=animateTown&&where(person.anchor,position.x,position.z)<35&&
      (!goal||where(goal,person.anchor.x,person.anchor.z)>3.4)&&!occupiesStoryLane(lane,person.track?.pose);
    if(person.visible)wakeResident(person,index);
  }
  moveWalkers(ambient,delta,[...fixed,...(rideType()==='bus'?[]:[position])]);
  const pedestrians=[...fixed];
  if (!rideType()||rideType()==='bike'&&bikePushing||rideType()==='scooter'&&scooterPushing) pedestrians.push(position);
  for (const person of ambient) if (person.visible&&person.track?.pose) pedestrians.push(person.track.pose);
  const occupied=occupiedCrossings(pedestrians.map(p=>({x:p.x,z:p.z,grade:groundHeight(p.x,p.z)>.36 ? 1 : 0})));
  if(safeTrip?.crossing!=null)occupied.add(safeTrip.crossing);
  if(!panel&&!document.hidden&&!patrolReview)advancePatrols(patrols,delta,occupied,pedestrians.filter(person=>!officers.includes(person)));
  return occupied;
}

function residentContact(a,b,gap=.56) {
  const people=[...permanentStreet,...ambient.filter(person=>person.visible&&person.track?.pose).map(person=>person.track.pose)];
  return people.some(person=>{
    const {point}=onSegment([person.x,person.z],a,b);
    return Math.hypot(person.x-point[0],person.z-point[1])<gap
      &&Math.abs(groundHeight(person.x,person.z)-position.y)<.35;
  });
}

function animateResidents(delta,elapsed) {
  const visible=[];
  const readingLens=panel?.kind==='diary-lens';
  for (const person of ambient) {
    if(!person.model)continue;
    person.model.root.visible=false;
    const at=person.track?.pose;
    if (readingLens||!at||!person.visible) continue;
    const y=groundHeight(at.x,at.z);
    projected.set(at.x,y+1.05,at.z).project(camera);
    if (Math.abs(projected.x)>.95||Math.abs(projected.y)>.93||projected.z< -1||projected.z>1) continue;
    visible.push({person,at,y,priority:Math.hypot(projected.x,projected.y)});
  }
  visible.sort((a,b)=>a.priority-b.priority);
  const people=visible.slice(0,reducedDetail?3:4);
  for (const {person,at,y} of people) {
    const {model}=person;
    model.root.visible=true;
    model.root.position.set(at.x,y,at.z);
    model.root.rotation.y=Math.atan2(at.dx,at.dz);
    model.animate(delta,elapsed,person.track.moving);
  }
  root.dataset.ambient=String(people.length);
}

function checkPatrol(type) {
  if(safeThisFrame||chapterOneLocked(game))return;
  const target={x:position.x,z:position.z,y:position.y,grade:streetAt(position.x,position.z).roadGrade};
  const next=encounterPatrol(game,patrols,target,type);
  if(next===game)return;
  const officer=next.mobility.notice.officer;
  enforcement=officer.kind==='car'?{id:officer.id,start:performance.now()}:null;
  game=next;save({quietFeedback:!!enforcement});hud();setPanel({kind:'patrol'});
}

function initializePatrols() {
  patrols=createPatrols(game.brain.seed,game.mobility.patrol);
  enforcement=null;
  policeModels??=patrolModels(street,patrols);
}

function animatePatrol(delta,elapsed) {
  const now=elapsed*1000;
  const active=carEnforcement(enforcement,now);
  let engine=Infinity,siren=null;
  for (const patrol of patrols) {
    const at=patrol.pose, model=policeModels.get(at.id);
    const dist=where(at,position.x,position.z);
    const on=active===at.id;
    if(at.kind==='car')engine=Math.min(engine,dist/osm.scale);
    if(on)siren={id:at.id,elapsed:now-enforcement.start,distance:dist/osm.scale};
    model.beacon?.(on,now-(enforcement?.start??now),reduced.matches);
    model.root.visible=dist<29;
    if (model.root.visible) {
      model.root.position.set(at.x,at.y,at.z);
      model.root.rotation.y=Math.atan2(at.dx,at.dz);
      model.animate?.(delta,elapsed,at.moving);
    }
  }
  root.toggleAttribute('data-car-enforcement',!!active);
  return {engine,siren};
}

function finishLoadingFrame() {
  if(!modelReady||!initialWorldReady||loadingScreen.hidden)return;
  loadingScreen.querySelector('progress').value=100;
  loadingScreen.hidden=true;
  street.userData.warmSurroundings();
  animateTown=true;
  performance.measure('게임 모듈 평가 후 첫 조작','game-module');
  window.dispatchEvent(new Event('teum-ready'));
  setTimeout(()=>{warmGuidance().catch(()=>{});},2500);
}

function tick(t) {
  const elapsed=t/1000, frame=lastTime?t-lastTime:17, delta=Math.min(.36,frame/1000);
  lastTime=t;
  if(introTrailer.opened&&loadingScreen.hidden){
    requestAnimationFrame(tick);
    return;
  }
  if(settlementActive(game)&&!document.hidden)settlementFlow.tick(Math.min(frame/1000,.35));
  recordChapterOne();
  feedback.animate(t);
  audio.music(!!game);
  if(view==='inside'||game?.chapterThree||panel?.cinematic)
    audio.world({outside:panel?.kind==='c3-world',people:panel?.kind==='c3-world'?1:0});
  if(fpsEnabled&&!document.hidden) {
    if(fpsOrigin)fpsFrames++;
    else fpsOrigin=t;
    if(t-fpsOrigin>=730) {
      fpsReadout.textContent=`${Math.round(1000*fpsFrames/(t-fpsOrigin))} FPS`;
      fpsOrigin=t;fpsFrames=0;
    }
  }
  const frozen=t<freezeUntil;
  root.toggleAttribute('data-frozen',frozen);
  if (frozen) { requestAnimationFrame(tick); return; }
  if(!renderer) {requestAnimationFrame(tick);return;}
  if(isAlleyPanel(panel)) {
    const mode=compactOsmArt?'osm-alley':'alley';
    if(root.dataset.mapRenderer!==mode)root.dataset.mapRenderer=mode;
    const moved=alley.render(renderer,width,height,t,Math.min(.12,delta));
    recordChapterOne(moved);
    finishLoadingFrame();requestAnimationFrame(tick);return;
  }
  if(loadingScreen.hidden&&sheet.hasAttribute('data-office-art')) { requestAnimationFrame(tick); return; }
  checkFreeTemptation();
  const settlementPhase=settlementOf(game)?.phase;
  const commuteScene=panel?.kind==='settlement-travel'&&(panel.busCut?'bus':settlementPhase?.startsWith('commute-')&&settlementPhase.slice(8));
  if((panel?.kind==='housing-cut'||commuteScene)&&housingCutDraw) {
    alley.invalidateBackdrop();
    if(root.dataset.mapRenderer!=='cut')root.dataset.mapRenderer='cut';
    housingCutDraw(renderer,camera.aspect,commuteScene||panel.step,t,panel.startedAt,reduced.matches);
    sheet.dataset.housingRenderer='three';
    finishLoadingFrame();requestAnimationFrame(tick);return;
  }
  if(seoulFlow.draw(renderer,camera.aspect,t,reduced.matches)) {
    finishLoadingFrame();
    requestAnimationFrame(tick);return;
  }
  if(openingDirector&&panel?.kind==='opening') {
    const progress=Math.max(0,(t-panel.startedAt)/cutMotionTimes[panel.index]);
    sheet.dataset.openingPerspective=openingDirector.render(renderer,camera.aspect,panel.index,progress,reduced.matches);
    sheet.dataset.openingRenderer='three';
    finishLoadingFrame();
    requestAnimationFrame(tick);return;
  }
  const compact=episodeAlleyArea();
  if(compact) {
    const mode=compactOsmArt?'osm-alley':'alley';
    if(root.dataset.mapRenderer!==mode)root.dataset.mapRenderer=mode;
    alley.backdrop(renderer,width,height,t,compact);
    finishLoadingFrame();requestAnimationFrame(tick);return;
  }
  const rendererMode=view==='inside'?'interior':'legacy';
  if(root.dataset.mapRenderer!==rendererMode)root.dataset.mapRenderer=rendererMode;
  if(t>=nextLearning){
    nextLearning=t+110;updateLearning(t);
    const world=game&&!document.hidden&&loadingScreen.hidden&&!exitTransition.active&&!panel&&!impact;
    gameplayHelp.sync(world,view!=='inside');
  }
  // Keep walking on time when rendering stalls, with short steps for wall collisions.
  const stepLimit=safeTrip&&!safeTrip.manual ? .018 : .05;
  const walkingDelta=portraitAudit&&safeTrip&&!safeTrip.manual?delta*auditWalkMultiplier:delta;
  const steps=Math.max(1,Math.ceil(walkingDelta/stepLimit));
  const storyLane=settlementWalkingLane();
  streetPeople=view==='inside'||rideType()==='bus'?[]:nearbyPeople(storyLane);
  if(!panel&&streetPeople.length) {
    const safe=separateSpawn(position,streetPeople,(dx,dz)=>terrainStep(position.x,position.z,dx,dz));
    if(safe!==position)position.set(safe.x,groundHeight(safe.x,safe.z),safe.z);
  }
  const before={x:position.x,z:position.z};
  safeThisFrame=!!safeTrip;
  if(safeTrip?.manual&&!panel)guidanceTime+=delta;
  moveBlock='';
  let moving=false;
  if (rideType()!=='bus') for (let step=0;step<steps;step++) moving=stride(walkingDelta/steps)||moving;
  if(roomOpen)moving=walkRoom(delta,elapsed);
  if(taeoWalking)taeoWalking.root.visible=false;
  const journey=panel?.kind==='settlement-travel'&&(settlementPhase==='office-journey'||panel.chapter===2)?
    drawSettlementWalk(delta,elapsed,panel.chapter===2):null;
  if(journey)moving=!reduced.matches;
  updateWalkingGuide(moving,Math.min(frame/1000,.5));
  if(moving!==isMoving)thoughtBox.toggleAttribute('data-moving',moving);
  syncThought(t,moving);
  if(game&&!panel)showMapIntro();
  if(moving){lastInput=t;friendTest?.activity();if(!panel)updateNearbyActions();}
  const occupied=view==='inside' ? null : pedestrianTraffic(delta,storyLane);
  const walkingOrPushing=!rideType()||rideType()==='bike'&&bikePushing;
  const roadOccupant=!safeThisFrame&&view!=='inside'&&walkingOrPushing ? streetAt(position.x,position.z) : null;
  roadSeconds=roadOccupant?.type==='road' ? roadSeconds+(!panel?delta:0) : 0;
  if (rideType()==='bus') advanceBus(t,occupied);
  if (isMoving&&!moving) {save();if(guide)updateGuide();}
  isMoving=moving;
  recordChapterOne(moving);
  if(showMovementHud)syncMovementHud();
  const scene=settlementInContract()?(contractRoom??=settlementContractRoom()):tableActive()?(datingScene??=cafeTable()):roomOpen?getPersonalRoom():view==='inside'?sceneFor(place):street;
  updateSettlementWorld(delta,elapsed,t);
  if(roomOpen&&scene===roomScene) {
    updateRoomEdit(scene,{shown:panel?.kind==='depth-decor',placing:panel?.placing,cell:roomCell,selected:panel?.selected});
  }
  if(!journey&&!frameMentorEncounter())faceCamera(delta);
  faceSpeaker();
  let trafficNear,vehicle=Infinity,patrolAudio;
  if (view!=='inside') {
    fpsAverage=fpsAverage*.95+Math.min(frame,240)*.05;
    if(!resolutionSettled&&loadingScreen.hidden&&!panel&&!document.hidden) {
      const selected=budget.sample(frame);
      if(selected) {
        resolutionSettled=true;
        reducedDetail=modestDevice||selected.reduced;
        if(renderer.getPixelRatio()!==selected.ratio)renderer.setPixelRatio(selected.ratio);
        root.dataset.renderRatio=String(selected.ratio);
        root.dataset.renderCalibrated='true';
        nextQuality=0;
      }
    }
    if(t>nextQuality) {
      qualityRadius=(modestDevice?29:reducedDetail?34:48)*Math.min(1.50,Math.max(1,1/zoomShown));
      nextQuality=t+1500;
    }
    const rider=!safeThisFrame&&(rideType()==='scooter'||rideType()==='bike'&&!bikePushing)&&!panel ?
      {from:before,x:position.x,z:position.z,grade:streetAt(position.x,position.z).roadGrade} : null;
    const traffic=street.userData.update(position.x,position.z,qualityRadius,delta,occupied,
      roadOccupant?.type==='road' ? {x:position.x,z:position.z,grade:roadOccupant.roadGrade,seconds:roadSeconds} : null,rider);
    blockedCrossings=traffic.blocked;
    if(safeTrip?.manual&&safeTrip.crossing!=null)for(const unit of patrols) {
      if(unit.spec.kind==='foot'||!unit.pose)continue;
      for(const crossing of crossingsAt(unit.pose.x,unit.pose.z,unit.pose.grade??0,.18))blockedCrossings.add(crossing.id);
    }
    if(traffic.riderHit&&!chapterOneLocked(game)&&!impact&&t>recoveryUntil) {
      const major=['primary','secondary','tertiary'].includes(streetAt(position.x,position.z)?.roadKind);
      if(major||chance(game.brain.seed,'scooter-contact/'+game.mobility.riskChecks)<.01)startTrafficAccident({major,fast:major});
      else {
        recoveryUntil=t+2400;
        game={...game,mobility:{...game.mobility,riskChecks:game.mobility.riskChecks+1}};
        showStreetNotice('급정거했어요. 차와 거리를 두세요.','scooter',1900);
      }
    }
    else if(rider&&!moving)checkPatrol('road');
    trafficNear=traffic.near;vehicle=traffic.engineDistance/osm.scale;
    root.dataset.yielding=traffic.yielding.concat(busYielding?['ride-bus']:[]).join(' ');
    mobilityProps.nearby(position.x,position.z,game?.mobility.parked);
    patrolAudio=animatePatrol(delta,elapsed);
    const hasScooter=rideType()==='scooter',mounted=hasScooter&&!scooterPushing;
    const cycling=rideType()==='bike',mountedBike=cycling&&!bikePushing;
    const ridingBus=rideType()==='bus';
    const firstPersonLens=panel?.kind==='diary-lens';
    player.root.visible=!ridingBus&&!firstPersonLens&&!exitTransition.active;
    playerRim.visible=!reducedDetail&&!ridingBus&&!firstPersonLens&&!exitTransition.active;
    if(playerRim.visible)playerRim.position.set(position.x+.68,position.y+2.11,position.z-.61);
    rideRig.position.copy(position);
    rideRig.rotation.y=player.root.rotation.y;
    if(hasScooter)playerScooter??=scooter(rideRig);
    if(playerScooter) {
      playerScooter.visible=hasScooter&&!impact;
      playerScooter.position.set(scooterPushing?.46:0,0,scooterPushing?.12:0);
    }
    if(cycling)playerBicycle??=bicycle(rideRig);
    if(playerBicycle) {
      playerBicycle.visible=cycling&&!impact;
      playerBicycle.position.set(bikePushing?.49:0,0,.13);
    }
    mobilityProps.showBus(ridingBus&&panel?.kind!=='bus-window');
    player.root.position.copy(position);
    if (mounted||mountedBike) player.root.position.y+=.155;
    playerShadow.visible=!ridingBus&&!firstPersonLens&&!exitTransition.active;
    playerShadow.position.set(position.x,position.y+.019,position.z);
    const bearing=Math.atan2(camera.position.x-position.x,camera.position.z-position.z)-player.root.rotation.y;
    const look=view==='overhead'&&!facingNpc ? T.MathUtils.clamp(Math.atan2(Math.sin(bearing),Math.cos(bearing)),-Math.PI/6,Math.PI/6) : 0;
    const lift=view==='overhead'?(moving?.12:T.MathUtils.lerp(.31,.49,Math.max(0,zoomShown-1))):.035;
    player.animate(delta,elapsed,moving,false,mounted||mountedBike?game.mobility.ride:null,{look,lift});
    if(impact) {
      const motion=trafficPose(impact.reviewTime??Math.max(0,(t-impact.at)/1000),reduced.matches);
      root.dataset.impact=motion.phase;
      player.root.rotation.z=motion.roll;
      if(motion.charge&&!impact.charged)chargeImpact();
      impactSpeech.hidden=motion.phase==='hitstop'||motion.phase==='standing';
      if(!impactSpeech.hidden) {
        projectedLabel.set(.1,Math.max(.96,player.height*Math.cos(motion.roll)),0)
          .applyAxisAngle(T.Object3D.DEFAULT_UP,player.root.rotation.y).add(player.root.position).project(camera);
        impactSpeech.style.left=`${(1+projectedLabel.x)*width/2}px`;
        impactSpeech.style.top=`${(1-projectedLabel.y)*height/2}px`;
      }
      if(motion.phase==='standing')finishImpact();
    }
    animateResidents(delta,elapsed);
    groundEffects.update(delta);
    if ((mounted||ridingBus||cycling)&&t>nextRideSave) {save();nextRideSave=t+1700;}
    glow.material.opacity=.21+Math.sin(elapsed*2.3)*.055;
  }
  if(patrolAudio&&!game?.chapterThree&&!panel?.cinematic)audio.world({
    outside:!!game,vehicle:Math.min(vehicle,patrolAudio.engine),people:Number(root.dataset.ambient??0),siren:patrolAudio.siren,
  });
  watchRoad(trafficNear,t);
  if(view!=='inside'&&!panel&&rideType()==='scooter'&&!safeTrip) {
    const facing=player.root.rotation.y;
    const offer=manualCrossing(position,[Math.sin(facing),Math.cos(facing)]);
    if(Boolean(offer.length)!==Boolean(crossingOffer.length)) {crossingOffer=offer;hud();}
    else crossingOffer=offer;
  } else crossingOffer=[];
  root.dataset.guidance=safeTrip?.replanning?'replanning':safeTrip?.waiting?'waiting':safeTrip?scooterPushing||bikePushing?'pushing':'moving':'';
  if(view!=='inside'&&!panel&&!impact&&!document.hidden&&game?.chapterTwo) {
    chapterFlow.tick(delta,{moving:Math.hypot(position.x-before.x,position.z-before.z)>.001,mode:rideType()??'walk',
      road:roadOccupant?.type==='road',safe:safeThisFrame,nearPatrol:patrols.some(item=>item.pose&&where(item.pose,position.x,position.z)<6)});
  }
  for (const [id, model] of avatars) if (!(journey&&id==='yuri')&&!roomOpen&&gamePoint(id,game?.personal).place===(place||'street')) {
    model.animate(delta,elapsed,false,panel?.kind==='dialogue'&&panel.lines[panel.index][0]===id);
  }
  if(lastScene!==scene||t>nextShadow) {renderer.shadowMap.needsUpdate=true;nextShadow=t+150;lastScene=scene;}
  const dx=camera.position.x-focus.x,dy=camera.position.y-focus.y,dz=camera.position.z-focus.z;
  const elevation=Math.atan2(dy,Math.hypot(dx,dz));
  if(view!=='inside') {
    const sight=panel?.kind==='diary-lens'?'lens':rideType()==='bus'?'bus':view;
    street.userData.haedeunEvening(!!game&&depthOf(game).time>=3);
    const visible=street.userData.occlusion(camera,position,sight,t,player.height,elevation);
    if(visible) {
      root.dataset.occludedBuildings=String(visible.occluded);
      root.dataset.cutawayBuildings=String(visible.cut);
      root.dataset.fadedBuildings=String(visible.faded);
      root.dataset.cutawayHeight=visible.cutHeight.toFixed(3);
      root.dataset.visibleBuildings=String(visible.drawn);
      root.dataset.detailedBuildings=String(visible.detailed);
    }
  }
  if(!exitTransition.draw(renderer,scene,camera,t,reduced.matches,roomReviewProgress))renderer.render(scene,camera);
  placeMarkers();placeSettlementMarker();roomLabels(scene,t);
  finishLoadingFrame();
  if ((view!=='inside'||roomOpen)&&rideType()!=='bus'&&t>nextMeasure) {
    const actor=roomOpen?roomPlayer:player;
    const bounds=actor.projectedBounds(camera);
    root.dataset.avatarHeight=bounds.height.toFixed(3);
    root.dataset.avatarX=bounds.x.toFixed(3);
    root.dataset.avatarY=bounds.y.toFixed(3);
    root.dataset.avatarArea=(bounds.width*bounds.height).toFixed(3);
    root.dataset.avatarFacing=T.MathUtils.radToDeg(normalizeAngle(actor.root.rotation.y)).toFixed(1);
    root.dataset.cameraYaw=T.MathUtils.radToDeg(Math.atan2(dx,dz)).toFixed(2);
    root.dataset.cameraPitch=T.MathUtils.radToDeg(elevation).toFixed(2);
    root.dataset.measuredView=roomOpen&&roomThird?'room':view;
    nextMeasure=t+135;
  }
  if (t>nextMap) { paintMap(); if (view!=='inside') {$('#hint').textContent=statusLine();$('#place').textContent=locationTitle();}showFirstIconLabels();nextMap=t+210; }
  root.dataset.walking=String(moving);root.dataset.position=`${position.x.toFixed(2)},${position.z.toFixed(2)}`;
  root.dataset.bikePushing=String(bikePushing);
  root.dataset.running=String(running);
  root.dataset.moveBlock=moveBlock;
  root.dataset.ground=view==='inside'?'inside':surfaceUnder(position.x,position.z);
  root.dataset.meters=meters.toFixed(2);
  root.dataset.frameMs=fpsAverage.toFixed(1);
  root.dataset.zoom=String(Math.round(zoom*100));
  root.dataset.orbit=String(Math.round(yaw*180/Math.PI));
  root.dataset.orbitTravel=String(orbitTravel);
  root.dataset.zoomChanges=String(zoomChanges);
  requestAnimationFrame(tick);
}

const showFirstIconLabels=iconLabels(root,()=>!!game&&!panel&&!gameplayHelp.townVisible()&&!document.hidden&&$('#app-loading').hidden,safeStorage());
$('#map-button').addEventListener('click',()=>{
  if(!game||panel||chapterOneLocked(game))return;
  setPanel({kind:'map'});
});
$('#look').addEventListener('click',toggleLook);
$('#run').addEventListener('click',toggleRun);
function setZoom(value,record=false) {
  const next=clampZoom(value);
  if(record&&Math.abs(zoom-next)>.025)zoomChanges++;
  zoom=next;$('#zoom span').textContent=`${Math.round(zoom*100)}%`;
  try {safeStorage()?.setItem(cameraKey,String(zoom));}catch { /* Keep the current camera when storage is disabled. */ }
  if(record&&game&&currentLesson(game)?.id==='orbit'&&zoomChanges>zoomLessonStart)tutorialMark('zoomed');
}
$('#zoom span').textContent=`${Math.round(zoom*100)}%`;
$('#zoom').addEventListener('click',()=>{
  setZoom(nextZoom(zoom),true);
  feedback.announce(`시점 ${Math.round(zoom*100)}%`,'story',{hold:1450});
});
$('#compass').addEventListener('click',()=>{
  yaw=defaultCameraYaw;shoulder=Math.PI;orbitVelocity=tiltVelocity=0;angleSnap=true;paintMap();
});
$('#exit').addEventListener('click',leave);
roomActionLayer.addEventListener('click',event=>{
  const control=event.target.closest('[data-room-action]');
  if(!control||!roomOpen||panel)return;
  if(control.hasAttribute('data-expanded'))useRoomAction(control.dataset.roomAction);
  else roomSelection={id:control.dataset.roomAction,at:roomPosition.clone()};
});
soundToggle.addEventListener('click',()=>{audio.toggle();syncSoundControls();});
$('#phone').addEventListener('click',()=>{
  if(!game?.story.charged)return;
  if(parkedStoryPhone) {
    const parked=parkedStoryPhone;parkedStoryPhone=null;
    if(parked.kind.startsWith('settlement-')&&!parked.chapter)settlementFlow.resume();
    else setPanel(parked);
    return;
  }
  if(settlementActive(game)){if(settlementWalking(game))settlementFlow.action('info');return;}
  tutorialMark('phone-open');
  setPanel({kind:'phone',tab:currentLesson(game)?.id==='phone'?'future':'messages'});
});
$('#quest-log').addEventListener('click',()=>{
  if(freeChapter(game))settlementFlow.action('board');
  else depthAction('log','');
});
settlementPin.addEventListener('click',()=>{
  if(panel)return;
  if(settlementNear())settlementFlow.arrive();
  else startMapGuidance();
});
coach.addEventListener('click',event=>{
  if(event.target.closest('[data-coach="skip"]'))tutorialMark('skip');
});
thoughtToggle.addEventListener('click',()=>{
  if(panel||impact)return;
  if(thoughtOpen){setThoughtDetails(thoughtGoal.hidden);return;}
  const now=performance.now();thoughtTimer.open(now,isMoving);syncThought(now);
});
function openTrackedGoal(){
  if(freeChapter(game)){settlementFlow.action('board');return;}
  if(!game)return;
  if(isAidChapter(game)) {
    if(wallReady(game))startWall();
    else startSecondChapter();
    return;
  }
  if(checkoutDue(game)){showDormCheckout();return;}
  if(game.housingStory.leasePending) {
    const near=closeTarget('q1');
    if(near)interactWith(near.target,'q1');
    else {guide='objective';updateGuide();setPanel({kind:'map'});}
    return;
  }
  if(rentalOptionDue(game)){setPanel({kind:'housing-rental-choice'});return;}
  if(seoulUnlocked(game)&&!game.chapterThree) {
    setPanel({kind:diaryEnabled(game)&&diaryFragment(game,2)?'diary-end':'c2-ending'});return;
  }
  const lesson=game&&currentLesson(game);
  if(lesson) {
    if(lesson.id==='log')depthAction('log','');
    if(lesson.id==='map')startMapGuidance();
    if(lesson.id==='npc'&&closeTarget())interactWith('landlord');
    return;
  }
  if (!game.story.charged) {setPanel({kind:'charger'});return;}
  if(firstHousingQuest(game)){openHousingQuest();return;}
  if(diaryEnabled(game)&&!diaryOf(game).playing) {
    const goal=activeMainDiary()??recommendedDiary(game);
    if(goal&&diaryPage(game,goal.id).open)openDiaryQuest(goal.id);
    else if(goal)setPanel({kind:'phone',tab:'future',section:'diary'});
    else setPanel({kind:'diary-end'});
    return;
  }
  if(game.chapterTwo?.phase==='job'&&game.depth?.route){setPanel({kind:'depth-semester'});return;}
  if(game.chapterTwo?.phase==='party'&&game.depth?.route&&!game.chapterTwo.vote){setPanel({kind:'depth-finishing'});return;}
  if(isSecondV2(game)){showSecondScene();return;}
  if(game.chapterTwo&&chapterFlow.tracker())return;
  const q=worldObjective(undefined,true);
  if (!q) setPanel({kind:'clear',beat:game.story.endingBeat});
  else if (q.q.giver==='sys'&&game.status[q.q.id]!=='accepted') offer(q.q);
  else if (closeTarget(q.q.id)) interactWith(q.target,q.q.id);
  else {guide='objective';updateGuide();setPanel({kind:'map'});}
}
$('#thought-go').addEventListener('click',()=>{
  if(!game||panel||impact)return;
  const open=openTrackedGoal;
  const lesson=currentLesson(game);
  if(roomOpen&&(!game.story.charged||lesson?.id==='desk')){useRoomAction('desk');return;}
  if(roomOpen&&lesson?.id==='door'){leave(true);return;}
  if(lesson?.id==='phone'){$('#phone').click();return;}
  if(lesson?.id==='orbit'){$('#zoom').focus({preventScroll:true});return;}
  if(lesson&&!['npc','card'].includes(lesson.id)||checkoutDue(game)||rentalOptionDue(game)||
    seoulUnlocked(game)&&!game.chapterThree){open();return;}
  const first=firstHousingQuest(game);
  if(first==='dorm'||first==='commute'&&where(byPlace.station,position.x,position.z)<4||
    game.housingStory.leasePending&&closeTarget('q1')){open();return;}
  if(first==='commute')guide='station';
  else if(game.housingStory.leasePending||lesson?.id==='npc'||lesson?.id==='card')guide='objective';
  else if(diaryEnabled(game)&&!diaryOf(game).playing) {
    const row=activeMainDiary()??recommendedDiary(game);
    if(!row||!diaryPage(game,row.id).open){open();return;}
    const step=diaryNextStep(row);
    const site=step&&diaryLocation(row.id,step);
    if(!site||nearDiaryScene(row.id,step)){open();return;}
    guide=`diary:${row.id}:${step}`;
  } else if(worldObjective(undefined,true)?.point)guide='objective';
  else {open();return;}
  if(mapState().selected)startMapGuidance();
  else open();
});

root.addEventListener('click',event=>{
  const button=event.target.closest('[data-chapter]');
  if (!button || !game || panel) return;
  const {chapter,value}=button.dataset;
  if(chapter==='settlement-arrive'){settlementFlow.arrive();return;}
  if(chapter==='go-direct'){
    const target=directTravelTarget();
    if(target&&arriveAtGuidedPlace(target))revealRideArrival();
    return;
  }
  if(chapter==='settlement-leave'){leave(true);guide='settlement';hud();updateGuide();return;}
  if(chapter==='settlement-board'){settlementFlow.action('board');return;}
  if (chapter==='enter') enter(value);
  else if(chapter==='near-actions')setPanel({kind:'near-actions',actions:[...$('#actions').querySelectorAll('button[hidden]')].map(action=>({
    chapter:action.dataset.chapter,value:action.dataset.value,label:action.textContent,
  }))});
  else if (chapter==='target') interactWith(value);
  else if(chapter==='diary-scene')playDiaryScene(...value.split(':'));
  else if(chapter==='diary-lens')openDiaryLens(value);
  else if(chapter==='depth-room')enterPersonalRoom();
  else if(chapter.startsWith('depth-')) depthAction(chapter.slice(6),value);
  else if(chapter.startsWith('campus-'))campusAction(chapter.slice(7),value);
  else if (chapter==='rent-quest'&&view!=='inside') interactWith('landlord','rent');
  else if(chapter==='housing-first')openHousingQuest();
  else if(chapter==='housing-neighbor'&&housingKind(game.personal)==='rent')
    say('housing-neighbor',neighborLines,()=>setPanel(null));
  else if(chapter==='housing-roommate'&&roomOpen&&housingKind(game.personal)==='dorm')
    say('housing-roommate',[['yuri','생활관 안내는 챙겼어? 저녁에 같이 읽자.']],()=>setPanel(null));
  else if(chapter==='housing-move'&&rentalOptionDue(game))setPanel({kind:'housing-rental-choice'});
  else if(chapter==='housing-late'&&lastTrainDue(game))setPanel({kind:'housing-last-train',mandatory:true});
  else if (chapter==='room') setPanel({kind:'room'});
  else if (chapter==='friend-settings'&&friendTest) setPanel({kind:'friend-settings'});
  else if (chapter==='rent-scooter'&&nearbyRental('scooter')?.id===value) openScooter(value);
  else if (chapter==='follow-route') {
    if(safeTrip&&!safeTrip.manual){stopSafeTrip();hud();updateGuide();}
    else startMapGuidance();
  }
  else if(chapter==='follow-speed'&&safeTrip&&!safeTrip.manual) {
    safeTrip.speed=safeTrip.speed===2?1.5:2;
    hud();
  }
  else if (chapter==='bus-stop'&&nearSite(busStops)?.id===value) setPanel({kind:'bus-stop',id:value,
    recommended:guidanceConnection?.mode==='bus'&&guidanceConnection.from.id===value?guidanceConnection.to.id:undefined});
  else if (chapter==='bike-rental'&&nearbyRental('bike')?.id===value) setPanel({kind:'bike-rental',id:value});
  else if (chapter==='rental-stop') requestRentalStop();
  else if (chapter==='rental-resume') remountRental(value);
  else if (chapter==='push-crossing'&&rideType()==='scooter'&&crossingOffer.length) followSafePath(crossingOffer,null,false,true);
  else if (chapter==='c2-street') chapterFlow.openStreet();
  else if (chapter==='c2-career'&&place===points.career.place) chapterFlow.interact('career');
  else if (chapter==='cancel-mount') cancelMount();
  else if (['scholarship','department','deposit'].includes(chapter)) setPanel({kind:chapter});
});

function closeFuturePhone() {
  if(!phoneMode(panel,authoredPhoneMode))return;
  if(panel.kind==='housing-phone-lesson') {
    setPanel({...panel,opened:false});
    return;
  }
  gameplayHelp.scene.dismiss();
  const origin=phoneOrigin(panel,authoredPhoneMode);
  if(authoredPhoneMode(panel)&&panel.kind!=='settlement-info') {
    parkedStoryPhone=panel;
    setPanel(null);
  }
  else if(!origin&&episodeAlleyArea()?.episode!=='health'&&settlementOf(game)?.phase==='black')settlementFlow.resume();
  else if(!origin&&game.chapterThree?.phase==='world'&&!isWallChapter(game))seoulFlow.action('world','',panel);
  else setPanel(origin);
}

function swapHousingPhone(mode) {
  if(!housingPhones()||!['present','future'].includes(mode)||phoneMode(panel,authoredPhoneMode)===mode)return;
  if(panel.kind==='housing-phone-lesson'){
    const step=mode==='future'?nextHousingLesson(panel.step,'switch'):panel.step;
    if(!panel.replay)rememberHousingLesson(step);
    setPanel({...panel,step,mode});
    return;
  }
  const source=panel.switchFrom??panel;
  if(phoneMode(source,authoredPhoneMode)===mode){setPanel(source);return;}
  const back=source.kind==='phone'?source.back:source;
  setPanel({kind:'phone',tab:mode==='present'?'messages':'future',section:mode==='future'?'home':undefined,
    back,switchFrom:source});
}

function rememberHousingLesson(step) {
  if(step===housingLessonStep)return;
  housingLessonStep=step;
  try {safeStorage()?.setItem(housingLessonKey,String(step));} catch { /* Keep this session's progress. */ }
}

function housingLessonAction(action,value) {
  const lesson=panel.kind==='housing-phone-lesson';
  if(action==='replay'&&panel.kind==='play-guide'){
    setPanel({kind:'housing-phone-lesson',step:0,replay:true,opened:false,back:panel});return;
  }
  if(!housingPhones())return;
  if(action==='skip'){
    if(lesson&&panel.replay){setPanel(panel.back);return;}
    if(housingLessonStep<=3)claimAlleyWalkHint();
    rememberHousingLesson(housingLessonDone);
    if(lesson)settlementFlow.resume();
    else setPanel(panel);
    return;
  }
  if(!lesson&&action==='acknowledge'&&housingLessonStep===5&&
    settlementOf(game)?.phase==='rebut-landlord'&&settlementOf(game).rebuttal.verdict==='correct'){
    rememberHousingLesson(nextHousingLesson(housingLessonStep,'rebuttal'));
    setPanel(panel);
    return;
  }
  if(!lesson)return;
  const {step,replay,back}=panel;
  if(action==='open'&&!panel.opened){
    const next=nextHousingLesson(step,'open');
    if(!replay)rememberHousingLesson(next);
    setPanel({...panel,step:next,opened:true,mode:panel.mode??'present'});
  } else if(step===2&&action==='notice'&&panel.mode==='future'){
    const next=nextHousingLesson(step,'notice');
    if(replay)setPanel({...panel,step:next,opened:false});
    else {
      rememberHousingLesson(next);
      settlementFlow.action('lesson-next');
    }
  } else if(replay&&step===3&&action==='walk'){
    setPanel({...panel,step:nextHousingLesson(step,'walk')});
  } else if(replay&&step===4){
    if(action==='inspect')setPanel({...panel,document:true});
    if(action==='evidence'&&panel.document)setPanel({...panel,step:nextHousingLesson(step,'evidence')});
  } else if(replay&&step===5){
    if(action==='practice-claim'&&!panel.practice)setPanel({...panel,practice:'claim'});
    if(action==='practice-card'&&panel.practice==='claim')setPanel({...panel,practice:'card'});
    if(action==='practice-submit'&&panel.practice==='card')setPanel({...panel,practice:'corrected'});
    if(action==='acknowledge'&&panel.practice==='corrected')setPanel(back);
  }
}

const panelScroller=()=>sheet.querySelector('.future-phone-content')??sheet.firstElementChild;

function closePanel() {
  if(atChapterOneTeaser())return;
  if(panel.kind==='housing-ch2-demo')return;
  if(panel.kind==='episode-alley')return;
  if(panel.kind==='episode-alley-room'){returnToAlley();return;}
  if(panel.kind==='save-upgrade')return;
  if(gameplayHelp.rebuttal.visible()){gameplayHelp.rebuttal.close();return;}
  if(gameplayHelp.scene.visible()){gameplayHelp.scene.dismiss();return;}
  if(panel.kind==='notebook-records'){setPanel(panel.back??null);return;}
  if(panel.kind==='c3-phone'){closeFuturePhone();return;}
  if(panel.kind==='housing-rent-story') {
    if(game.housingRent.scene==='document')housingRentAction('back');
    else closeFuturePhone();
    return;
  }
  if(['aid-story','wall-story'].includes(panel.kind))return;
  if(panel.wageOpen){closeWageCalculator();return;}
  if(panel.kind==='settlement-temptation'&&!panel.temptationChoice)return;
  if(panel.kind==='settlement-office'){settlementFlow.action('office-exit');return;}
  if(panel.kind==='settlement-office-notebook'){settlementFlow.action('office-return');return;}
  if(sheet.querySelector('.clue-notebook')&&panel.kind==='health-episode'){
    healthAction(panel.object?'health-paper-close':'health-notebook');return;
  }
  if(panel.kind==='settlement-scene'&&settlementOf(game)?.officeClues&&settlementOf(game).phase==='registry-intro'){
    settlementFlow.action('office-return');return;
  }
  if(sheet.querySelector('.paper-investigation')){putDownPaper();return;}
  if(panel.kind==='settlement-tip-answer'){closeRoadAnswer();return;}
  if(panel.kind==='real-open-intro'){openRealBenefits(false);return;}
  if(panel.chapter===3&&isThirdV2(game)&&thirdView(game).type==='handoff'){thirdAction('handoff-done');return;}
  if(panel.kind==='settlement-info'){settlementFlow.resume();return;}
  if(panel.kind==='phone'&&!panel.back&&episodeAlleyArea()?.episode!=='health'&&settlementOf(game)?.phase==='black'){settlementFlow.resume();return;}
  if(panel.kind==='settlement-board'){setPanel(null);return;}
  if(panel.kind==='phone'&&!panel.back&&sheet.querySelector('.clue-notebook')){
    setPanel({kind:'phone',tab:'future',section:'home'});return;
  }
  if(panel.kind==='housing-checkout')return;
  if (panel.kind.startsWith('c3-')) return;
  if(chapterFlow.close(panel))return;
  if(panel.kind==='depth-death')return;
  if (['pm-license','patrol','opening','charger','glitch','hospital','blackout','incident'].includes(panel.kind)) return;
  if (panel.kind==='card'&&panel.found) {
    if(panel.finish)panel.finish();else finishCard();
  }
  else if (panel.kind==='level') afterReward();
  else setPanel(panel.retry?.card ?? panel.back ?? null);
}

let portalSwipe;
sheet.addEventListener('pointerdown',event=>{
  const area=event.target.closest('[data-wall-dismiss]');
  if(area&&event.isPrimary)portalSwipe={area,id:event.pointerId,x:event.clientX,y:event.clientY};
});
sheet.addEventListener('pointercancel',()=>{portalSwipe=null;});
sheet.addEventListener('pointerup',event=>{
  const start=portalSwipe;portalSwipe=null;
  if(start?.id===event.pointerId&&start.area.isConnected&&
    (Math.abs(start.x-event.clientX)>=38||start.y-event.clientY>=34)) {
    event.preventDefault();start.area.closest('.handset-view')?.querySelector('.phone-bottom button')?.click();
  }
});
sheet.addEventListener('submit',event=>{
  if(event.target.id==='ch2-demo-note'&&panel?.kind==='housing-ch2-demo') {
    event.preventDefault();
    if(!chapterTwoDemoAction('post',new FormData(event.target).get('note')))
      event.target.querySelector('[role=status]').hidden=false;
    return;
  }
  if(event.target.id==='housing-rent-note'&&panel?.kind==='housing-rent-story') {
    event.preventDefault();
    const value=sanitizeWallNote(new FormData(event.target).get('note'));
    if(value)housingRentAction('post',value);
    else event.target.querySelector('[role=status]').hidden=false;
    return;
  }
  if(event.target.id!=='wall-custom-note'||panel?.kind!=='wall-story')return;
  event.preventDefault();
  const value=sanitizeWallNote(new FormData(event.target).get('note'));
  if(value)wallAction('post',value);
  else event.target.querySelector('.wall-note-error').hidden=false;
});
for(const eventName of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
  sheet.addEventListener(eventName,event=>{if(isAlleyPanel(panel))alley.stick(event);});
sheet.addEventListener('click',event=>{
  const art=event.target.closest('[data-hotspot-edit] :is(.office-art,.health-room-art)');
  if(art) {
    art.querySelector('[data-hotspot-coordinates]').textContent=investigationCoordinates(event,art);
    return;
  }
  if(inspectPaperLine(event.target))return;
  const info=event.target.closest('.official-sources :is(summary,a)');
  if(friendTest&&info) {
    const card=panel?.kind==='card'?cardsFor(game)[panel.id]?.t:'';
    if(info.matches('a'))friendTest.click(info.hasAttribute('data-test-today')?'today':'source',card);
    else if(!info.parentElement.open)friendTest.click('more',card);
  }
  if(event.target.matches('.seoul-walk')&&panel?.kind==='c3-world') {
    const rect=surface.getBoundingClientRect();
    seoulFlow.walkPoint((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height);
    return;
  }
  const action=event.target.closest('[data-action]');if(!action||!panel) return;
  const {action:name,value}=action.dataset;
  if(demoMode&&name==='demo-ch2'&&panel.kind==='settlement-scene'&&settlementOf(game)?.phase==='ending'&&settlementOf(game).shot===1) {
    settlementFlow.action('start-two');
    return;
  }
  if(panel.kind==='housing-ch2-demo') {
    if(name==='demo-restart')resetSave();
    else if(name==='clue-notebook-select')chapterTwoDemoAction('evidence',value);
    else if(name.startsWith('ch2-demo-'))chapterTwoDemoAction(name.slice(9),value);
    else if(name.startsWith('settlement-rebuttal-'))chapterTwoDemoAction(name.slice(20),value);
    return;
  }
  if(atChapterOneTeaser()) {
    if(name==='demo-restart')resetSave();
    return;
  }
  if(miniLessons[panel.kind]&&!['close','depth-mini'].includes(name)) {
    const next=acknowledgeMini(game,panel.kind);
    if(next!==game){game=next;save();sheet.querySelector('.mini-coach')?.remove();}
  }
  if(name==='alley-place'&&isAlleyPanel(panel))alley.place(value);
  else if(name==='alley-list'&&isAlleyPanel(panel)) {
    const list=sheet.querySelector('[data-alley-list-options]');
    list.hidden=!list.hidden;
    action.setAttribute('aria-expanded',String(!list.hidden));
  }
  else if(name==='clue-notebook-tab'&&clueNotebookTabs.includes(value))setPanel({...panel,notebookTab:value});
  else if(['notebook-open','notebook-record-tab'].includes(name)&&clueNotebookTabs.includes(value)){
    const current=sheet.querySelector('.clue-notebook')?.dataset.notebookTab;
    if(value===current)return;
    if(panel.kind==='notebook-records'&&panel.originTab===value){setPanel(panel.back);return;}
    if(panel.kind==='notebook-records')setPanel({...panel,notebookTab:value,notebookFocus:undefined});
    else setPanel({kind:'notebook-records',notebookTab:value,originTab:current,back:panel});
  }
  else if(name==='clue-notebook-select')setPanel({...panel,notebookFocus:value});
  else if(name==='notebook-phone-home')setPanel({kind:'phone',tab:'future',section:'home',back:panel.back});
  else if(name==='housing-phone-switch')swapHousingPhone(value);
  else if(name.startsWith('housing-lesson-'))housingLessonAction(name.slice(15),value);
  else if(name==='alley-enter'&&isAlleyPanel(panel))alley.enter();
  else if(name==='alley-exit')returnToAlley();
  else if(name==='alley-phone'&&isAlleyPanel(panel)) {
    const parked=parkedStoryPhone;parkedStoryPhone=null;
    setPanel(parked??{kind:'phone',tab:'future',section:'home',back:panel});
  }
  else if(name==='alley-settings'&&isAlleyPanel(panel))setPanel({kind:'player-settings',back:panel});
  else if(name==='alley-stick-setting'&&panel.kind==='player-settings') {
    alleyStick=!alleyStick;
    try {safeStorage()?.setItem(alleyStickKey,alleyStick?'1':'0');} catch { /* Apply for this session. */ }
    action.setAttribute('aria-pressed',String(alleyStick));
    action.querySelector('span').textContent=alleyStick?'끄기':'켜기';
  }
  else if(name==='clue-hints-setting'&&panel.kind==='player-settings') {
    alwaysClueHints=!alwaysClueHints;
    try {safeStorage()?.setItem(clueHintsKey,alwaysClueHints?'1':'0');} catch { /* Apply for this session. */ }
    action.setAttribute('aria-pressed',String(alwaysClueHints));
    action.querySelector('span').textContent=alwaysClueHints?'켜짐':'꺼짐';
  }
  else if(panel.kind==='housing-rent-story'&&name.startsWith('housing-rent-'))housingRentAction(name.slice(13),value);
  else if(panel.kind==='housing-rent-story'&&name.startsWith('settlement-rebuttal-'))housingRentAction(name.slice(20),value);
  else if(panel.kind==='housing-rent-story'&&name==='settlement-next')housingRentAction('next');
  else if(panel.kind==='health-episode'&&(name.startsWith('health-')||name.startsWith('settlement-rebuttal-')))
    healthAction(name,value);
  else if(name.startsWith('settlement-')) {
    const settlementAction=name.slice(11);
    if(panel.chapter===3)thirdAction(settlementAction,value);
    else if(panel.chapter===2) {
      if(isAidChapter(game))aidAction(settlementAction,value);
      else secondAction(settlementAction,value);
    }
    else if(settlementAction==='reply'&&housingPhones()&&settlementOf(game)?.phase==='message') {
      sendPhoneReply(sheet,action.textContent,reduced.matches,()=>settlementFlow.action(settlementAction,value),800);
    } else if(!gameplayHelp.rebuttal.handle(settlementAction,value,settlementFlow.action))
      settlementFlow.action(settlementAction,value);
  }
  else if(name.startsWith('wall-')&&panel.kind==='wall-story')wallAction(name.slice(5),value);
  else if(name==='wall-start'&&wallReady(game))startWall();
  else if(name.startsWith('aid-')&&panel.kind==='aid-story')aidAction(name.slice(4),value);
  else if(name.startsWith('housing-'))housingAction(name.slice(8),value);
  else if(name==='third-start')startThirdChapter();
  else if(name==='second-explore'&&panel.chapter===2)exploreAfterSecond();
  else if(name==='next-chapter'&&panel.kind==='phone')nextChapterFromPhone();
  else if(name==='episode-open'&&panel.kind==='phone'&&panel.tab==='future')openEpisodeApp(value);
  else if(name==='health-start'&&panel.section===healthEpisodeSection) {
    openHealthEpisode(panel);
  }
  else if(name==='temptation-choice'&&panel.kind==='settlement-temptation')answerFreeTemptation(value);
  else if(name==='wage-open')openWageCalculator();
  else if(name==='wage-close'&&panel.wageOpen)closeWageCalculator();
  else if(name==='third-share'||name==='third-copy')shareThirdPhone(name==='third-copy');
  else if(name==='third-close-share')thirdAction('handoff-done');
  else if(name.startsWith('c3-'))seoulFlow.action(name.slice(3),value,panel);
  else if (name==='paper-put-down')putDownPaper();
  else if(name==='future-phone-close')closeFuturePhone();
  else if (name==='close') closePanel();
  else if(name==='sound-settings')setPanel({kind:'sound-settings',back:panel});
  else if(name==='intro-replay'&&panel.kind==='player-settings')introTrailer.open({replay:true});
  else if(name==='play-guide'&&panel.kind==='player-settings')setPanel({kind:'play-guide',back:panel});
  else if(name==='health-guide'&&panel.kind==='player-settings') {
    healthGuide.select(value);
    for(const option of sheet.querySelectorAll('[data-action="health-guide"]')) {
      option.setAttribute('aria-pressed',String(option.dataset.value===healthGuide.value));
    }
  }
  else if(name==='sound-toggle'&&panel.kind==='sound-settings') {audio.toggle();syncSoundControls();}
  else if(name==='movement-hud'&&panel.kind==='player-settings') {
    showMovementHud=!showMovementHud;
    if(!showMovementHud)running=false;
    try {safeStorage()?.setItem(movementHudKey,showMovementHud?'1':'0');}catch { /* Current session still uses the choice. */ }
    const toggle=event.target.closest('[data-action="movement-hud"]');
    toggle.setAttribute('aria-pressed',String(showMovementHud));toggle.querySelector('span').textContent=showMovementHud?'켜짐':'꺼짐';
    hud();
  }
  else if(name==='app-info'&&panel.kind==='player-settings') {
    const current=panel;
    import('./release-info.mjs').then(({infoScreen})=>{
      if(panel===current)setPanel({kind:'app-info',render:infoScreen,back:current});
    }).catch(()=>{if(panel===current)setPanel({...current,message:'정보 화면을 불러오지 못했어요.'});});
  }
  else if(['text-size','reduced-motion'].includes(name)&&panel.kind==='player-settings') {
    const scroll=panelScroller().scrollTop;
    if(name==='text-size')reduced.setTextSize(value);
    else {reduced.toggleMotion();orbitVelocity=tiltVelocity=0;}
    setPanel(panel);
    panelScroller().scrollTop=scroll;
    sheet.querySelector(name==='text-size'?`[data-action="text-size"][data-value="${reduced.textSize}"]`:'[data-action="reduced-motion"]')?.focus({preventScroll:true});
  }
  else if(name==='save-copy'&&game)copyIntoPanel(backupCode(writeSave(game)),'저장 백업 코드를 복사했어요.');
  else if(name==='save-import')setPanel({kind:'save-import',back:panel});
  else if(name==='save-reset')setPanel({kind:'save-reset',back:panel});
  else if(name==='save-reset-confirm'&&['save-reset','save-recovery','save-upgrade'].includes(panel.kind))resetSave();
  else if(name.startsWith('depth-'))depthAction(name.slice(6),value);
  else if(name.startsWith('campus-'))campusAction(name.slice(7),value);
  else if(name==='c2-leave-wage'&&diaryEnabled(game))setPanel({kind:'phone',tab:'future',section:'diary'});
  else if(name.startsWith('c2-')) {
    if(panel.chapter===2)secondAction(name.slice(3),value);
    else chapterFlow.action(name.slice(3),value,panel);
  }
  else if(name==='chapter-two-start')startSecondChapter();
  else if (name==='next-shot') nextCut();
  else if (name==='skip-opening') endOpening();
  else if (name==='plug-phone') {
    game={...game,story:{...game.story,charged:true}};
    save();hud();showStreetNotice(story.opening.after.joke.replace(/^.*'(.+)'$/,'$1'),'story',3000);
    setPanel({kind:'phone',tab:'future'});
  } else if (name==='future-tab') {
    if(settlementAppLock(game,value)||focusHousingStory(game)&&['lens','search','hanmadi'].includes(value))return;
    const returnToStory=item=>['aid-story','wall-story','housing-rent-story'].includes(item?.kind)||item?.kind?.startsWith('settlement-');
    const back=returnToStory(panel)?panel:returnToStory(panel.back)||isAlleyPanel(panel.back)?panel.back:undefined;
    const open=()=>setPanel({kind:'phone',tab:'future',section:value,back});
    if(value==='bank'&&panel.section!=='bank')counterTicket('미래 은행',open,panel);
    else open();
  }
  else if(name==='resume-housing-story') {
    if(game.housingRent?.scene==='done')return;
    selectAlleyEpisode('housing');
    if(game.housingChapterTwo)showHousingChapterTwo();
    else if(game.housingRent)showHousingRent();
    else if(settlementActive(game))settlementFlow.resume();
    else startSecondChapter();
  }
  else if(name==='ticket-next'&&panel.kind==='counter-ticket')panel.finish?.();
  else if(['room-rest','room-sleep'].includes(name)&&panel.kind==='room-action') {
    setPanel(null);depthAction(name==='room-sleep'?'sleep':'rest','');
  }
  else if(name==='room-call'&&panel.kind==='room-action'&&value==='yuri') {
    const recent=game.messages.findLast(([who])=>who==='유리');
    if(recent)say('room-call',[['yuri',recent[1]]],()=>setPanel(null));
    else say('room-call',[['sys','유리가 전화를 받지 못했어요.']],()=>setPanel(null));
  }
  else if(name==='room-document'&&panel.kind==='room-action'&&game.cards.includes(value))
    setPanel({kind:'card',id:value,back:panel});
  else if(name==='diary-restore') {
    const tutorial=currentLesson(game)?.id==='phone';
    if(tutorial&&value!=='d1_yuri_deposit')return;
    const rehearsal=tutorial&&(tutorialOf(game).practice||diaryPage(game,value).open);
    const next=rehearsal?game:restoreDiaryPage(game,value);
    if(!rehearsal&&next===game)return;
    game=next;
    if(tutorial)tutorialMark('diary-restored');
    if(tutorial&&firstHousingQuest(game))tutorialMark('skip');
    save();setPanel({kind:'phone',tab:'future',section:'diary',restored:value,entry:tutorial?value:null,
      practicePreview:rehearsal?value:null,tutorialRecovered:tutorial});
  }
  else if(name==='diary-quest')openDiaryQuest(value);
  else if(name==='diary-helmet-guide') {
    const nearby=nearbyRental('scooter');
    if(nearby){openScooter(nearby.id);return;}
    const rack=[...scooterRacks].sort((a,b)=>where(a,position.x,position.z)-where(b,position.x,position.z))[0];
    guide='rack:'+rack.id;updateGuide();setPanel({kind:'map',back:panel});
  }
  else if(name==='diary-home-guide') {
    if(roomOpen){setPanel(null);return;}
    const home=housingPlace(game.personal);
    if(view==='inside'&&place===home){setPanel(null);enterPersonalRoom();return;}
    guide=home;updateGuide();setPanel({kind:'map',back:panel});
  }
  else if(name==='diary-rewrite-next'&&panel.kind==='diary-rewrite')panel.finish?.();
  else if(name==='diary-last-page')setPanel({kind:'diary-end'});
  else if(name==='chapter-one-town'&&panel.kind==='diary-end')setPanel(null);
  else if(name==='diary-fragment'&&panel.kind==='diary-end') {
    const next=recoverDiaryFragment(game,Number(value));
    if(next!==game){game=value==='1'?depthPatch(next,{townWelcomePending:true}):next;save();hud();playKeySound();setPanel({...panel,recovered:true});}
  }
  else if(name==='diary-start-chapter'&&panel.kind==='diary-end'&&diaryChapter(game)===1&&diaryFragment(game,1)) {
    game={...game,story:{...game.story,chapter2:true,endingBeat:3}};
    save();startSecondChapter();
  }
  else if(name==='diary-lens')openDiaryLens(value);
  else if(name==='diary-focus'&&panel.kind==='diary-lens'&&panel.id===value&&nearDiaryLens(value)) {
    const item=lensScene(value);
    const next=focusDiaryLens(game,value,item.clue_for);
    if(next!==game||diaryOf(game).lens[value]) {
      game=next;save();playKeySound();setPanel({...panel,revealed:true});
    }
  }
  else if(name==='diary-visit'&&panel.kind==='diary-quest')visitDiary(panel.id,value);
  else if(name==='diary-gaps'&&panel.diaryBoard===value)playDiaryScene(value,'board');
  else if(name==='diary-search'&&diarySearch[Number(value)]) {
    const index=Number(value);
    if(!diaryOf(game).searchViewed?.includes(index)&&diaryOf(game).charge<diarySearchCost(index))return;
    game=readDiarySearch(game,index);save();setPanel({...panel,searchIndex:index});
  }
  else if(name==='diary-collect'&&panel.kind==='diary-quest'&&panel.id===value&&diaryStage(game,value)==='cards') {
    const shown=cardsFor(game), row=diaryEntry(value);
    const newId=diaryCardIds(game,row).find(id=>shown[id]&&!game.cards.includes(id));
    game=collectDiaryCards(game,value);save();
    if(newId)revealKey(newId,()=>openDiaryQuest(value,'현실 열쇠 발견. 카드가 도감에 저장됐어요.'));
    else if(diaryCardIds(game,row).some(id=>shown[id]))openDiaryQuest(value,'도감에서 카드를 다시 볼 수 있어요.');
    else openDiaryQuest(value,'면담 전에 물어볼 것을 정리했어요.');
  }
  else if(name==='diary-view-card'&&game.cards.includes(value)&&cardsFor(game)[value]&&!episodeCardLocked(game,value))
    setPanel({kind:'card',id:value,back:panel});
  else if(name==='diary-paper'&&panel.kind==='diary-choice'&&panel.id==='d2_loan') {
    const picked=panel.picked.includes(value)?panel.picked.filter(id=>id!==value):[...panel.picked,value];
    setPanel({...panel,picked});
  }
  else if(name==='diary-answer'&&panel.kind==='diary-choice')answerDiary(panel.id,value);
  else if (name==='ending-next') {
    const beat=Math.min(story.chapter_end.beats.length-1,(panel.beat??0)+1);
    const endingBeat=Math.max(game.story.endingBeat,beat);
    game={...game,story:{...game.story,endingBeat,chapter2:endingBeat===3}};
    save();setPanel({kind:'clear',beat});
  } else if (name==='share-ending') {
    const url=friendShareUrl();
    if(settlementOf(game)&&!game.chapterThree)setPanel({kind:'ending-share',back:panel,nativeShare:!!url&&!!navigator.share});
    else if(url&&navigator.share)navigator.share({title:'틈',text:game.chapterThree?.line??'3년 뒤의 내 폰을 받았어. 다음 일기는 네가 열어 봐.',url})
      .catch(error=>{if(error.name!=='AbortError')setPanel({kind:'ending-share',back:panel});});
    else setPanel({kind:'ending-share',back:panel});
  } else if(name==='share-native') {
    const url=friendShareUrl();
    if(url&&navigator.share)navigator.share({title:'틈',text:endingShareText(),url})
      .catch(error=>{if(error.name!=='AbortError')copyIntoPanel(endingShareText()+'\n'+url,'공유 링크를 복사했어요.');});
  } else if(name==='share-link-copy') {
    const url=friendShareUrl();
    if(url)copyIntoPanel(endingShareText()+'\n'+url,'공유 링크를 복사했어요.');
    else reportCopyStatus('웹 주소에서 열면 공유 링크를 복사할 수 있어요.');
  } else if(name==='friend-end'&&friendTest) {
    friendTest.finish();setPanel({kind:'friend-survey',back:panel});
  } else if(name==='friend-settings'&&friendTest) {
    setPanel({kind:'friend-settings',back:panel});
  } else if (name==='scholarship-check') setPanel({kind:'scholarship'});
  else if (name==='scholarship-answer') {
    const previous=game.story.scholarship;
    game=recordScholarship(game,value);save();
    const card={kind:'card',id:'national_scholarship',found:true};
    const change=game.story.updates.find(row=>row.id==='national_scholarship');
    if(change&&previous!==value) showGlitch(change,()=>revealKey('national_scholarship'));
    else if(previous===null) revealKey('national_scholarship');
    else setPanel(card);
  } else if (name==='department') {
    const prior=professorPlace(game.personal),personal=normalizeProfile({...game.personal,department:value});
    game={...game,personal,story:{...game.story,departmentAsked:true}};
    if(prior!==professorPlace(personal)) interiors.delete(professorPlace(personal));
    guide='objective';save();hud();updateGuide();setPanel(null);
  } else if (name==='deposit-finish'&&!game.story.deposit) {
    const data=storyUpdate({...game.story,deposit:true},'yuri_deposit');
    game={...game,story:data};save();hud();showGlitch({id:'yuri_deposit'},()=>setPanel(null));
  } else if (name==='leave-hospital'&&game.mobility.hospital) {
    const [x,z]=game.mobility.hospital.recovery;
    game=leaveHospital(game);position.set(x,groundHeight(x,z),z);
    recoveryUntil=performance.now()+9000;angleSnap=true;roadSeconds=0;
    save();hud();updateGuide();showGlitch({id:'accident'},()=>setPanel({kind:'phone',tab:'future'}));
  } else if (name==='settle-incident') {
    game=settleIncident(game,value==='agreement');save();hud();setPanel({kind:'incident-result',agreement:value==='agreement'});
  }
  else if (name==='next-line') {
    if (panel.index+1<panel.lines.length) setPanel({...panel,index:panel.index+1});
    else {thoughtTimer.event();panel.finish?.();}
  } else if (name==='choice') {thoughtTimer.event();panel.finish?.(Number(value));}
  else if (name==='accept'||name==='defer') {
    game=questDecision(game,value,name==='accept'?'accepted':'deferred');
    guide='objective';
    save();hud();updateGuide();setPanel(null);
  } else if(name==='near-action'&&panel.kind==='near-actions') {
    const chosen=panel.actions[Number(value)];
    if(chosen) {
      const action=[...$('#actions').querySelectorAll('button[hidden]')].find(item=>
        item.dataset.chapter===chosen.chapter&&item.dataset.value===chosen.value);
      setPanel(null);action?.click();
    }
  } else if(name==='map-places')setPanel({kind:'map-places',back:{kind:'map'}});
  else if (name==='guide') {
    guidanceConnection=null;routeCache=null;guide=value;updateGuide();setPanel({kind:'map'});
    if(value==='office')tutorialMark('map');
  }
  else if (name==='walk-guidance')startMapGuidance();
  else if(name==='guidance-help'&&panel.kind==='guidance-help') {
    const {target,resume}=panel;
    if(value==='go')arriveAtGuidedPlace(target);
    else {
      setPanel(null);
      if(resume?.path?.length) {followSafePath(resume.path,target,resume.partial,resume.manual);safeTrip.speed=resume.speed;}
    }
  }
  else if (name==='long-trip'&&panel.kind==='guidance-long-trip')chooseLongTrip(value);
  else if (name==='guide-return-center')returnToTown();
  else if (name==='guidance-alternative'&&panel.kind==='guidance-alternative') guideAlternative(value);
  else if(name==='road-catalog')setPanel({kind:'settlement-road-catalog',back:panel});
  else if(name==='road-inbox-collect')openRoadTip(value);
  else if(name==='road-choose'&&panel.kind==='settlement-tip')answerRoadTip(value);
  else if(name==='road-dismiss'&&panel.kind==='settlement-tip-answer')closeRoadAnswer();
  else if(name.startsWith('hanmadi-'))hanmadiAction(name,value);
  else if(name==='real-open'&&canOpenRealBenefits(game))openRealBenefits(true,panel);
  else if(name==='real-open-answer'&&panel.kind==='real-open-intro')openRealBenefits(value==='yes');
  else if (name==='reveal'&&panel.kind==='key') {
    const finish=panel.finish;
    setPanel({kind:'card',id:value,found:true,stamped:true,finish});
  }
  else if (name==='finish-card') {
    if(panel.finish)panel.finish();
    else finishCard();
  }
  else if (name==='after-level') afterReward();
  else if (name==='open-my-cards') setPanel({kind:'notebook-records',notebookTab:'cards',back:panel});
  else if (name==='phone-tab') setPanel({kind:'phone',tab:value,back:panel.back});
  else if (name==='toggle-fps'&&showDeveloperTools) toggleFPS();
  else if (name==='player-settings') setPanel({kind:'player-settings',back:['phone','c3-phone','settlement-info'].includes(panel.kind)?panel:{kind:'phone',tab:'messages'}});
  else if(name==='ride-skip-setting'&&panel.kind==='player-settings') {
    alwaysSkipRides=!alwaysSkipRides;
    try {safeStorage()?.setItem(rideSkipKey,alwaysSkipRides?'1':'0');}catch { /* Keep the choice for this page. */ }
    action.setAttribute('aria-pressed',String(alwaysSkipRides));
    action.querySelector('span').textContent=alwaysSkipRides?'켜짐':'꺼짐';
  }
  else if(name==='long-trip-prompt'&&panel.kind==='player-settings') {
    game=setLongTripPrompt(game,!!transitOf(game).skipLongTripPrompt);
    save();setPanel(panel);
    sheet.querySelector('[data-action=long-trip-prompt]')?.focus({preventScroll:true});
  }
  else if (name==='edit-finances') setPanel({kind:'finances'});
  else if (name==='edit-profile') setPanel({kind:'edit-profile',back:panel});
  else if (name==='rent-check') continueRentCheck();
  else if (name==='rent-retry') showRentRetry(panel,rentRetryFields(game));
  else if (name==='rent-answer') answerRent(['age','monthlyIncome'].includes(panel.field) ? null : value);
  else if (name==='transport-map') setPanel({kind:'transport-map',back:{kind:'map'}});
  else if (name==='transport-filter'&&allTransitLayers.includes(value)) {
    shownTransit=allTransitLayers.filter(layer=>layer===value?!shownTransit.includes(layer):shownTransit.includes(layer));
    try {safeStorage()?.setItem(transitLayerKey,JSON.stringify(shownTransit));} catch { /* The filter still works in this session. */ }
    setPanel({kind:'map'});paintMap();
    sheet.querySelector('[data-action="transport-filter"][data-value="'+value+'"]')?.focus({preventScroll:true});
  }
  else if (name==='transport-pick'&&transitSite(value)) setPanel({kind:'transport-pick',id:value,back:panel});
  else if (name==='transport-quick') startQuickTravel(value);
  else if (name==='transport-card') openTransitCard(value);
  else if (name==='ieung-vote'&&panel.kind==='card'&&panel.id==='ieung_debate') {
    game=voteOnIeung(game,value);
    if(panel.back?.id==='d9_opinion')finishDiaryScene('d9_opinion');
    else {save();setPanel(panel);}
  }
  else if(name==='diary-pm-vote'&&panel.kind==='card'&&panel.id==='pm_law_vote'&&panel.back?.id==='d9_opinion') {
    game={...game,chapterTwo:{...game.chapterTwo,vote:value}};
    if(diaryByDeadline(game,'d9_opinion'))finishDiaryScene('d9_opinion');
    else {save();setPanel(panel);}
  }
  else if (name==='ieung-subscriber'&&panel.kind==='card'&&panel.id==='ieung_pass') {
    game=markSubscription(game,policyDate(game));save();setPanel(panel);
  }
  else if (name==='board-bus') startBus(value);
  else if (name==='bus-window-skip'&&panel.kind==='bus-window') busTrip?.presentation.requestSkip();
  else if (name==='bike-confirm') rentBicycle(value);
  else if (name==='rental-return'||name==='rental-park') confirmRentalStop(name);
  else if (name==='pm-license') {game=setLicense(game,value);save();openScooter(panel.id);}
  else if (name==='scooter-panel') openScooter(value);
  else if (name==='helmet-task') {
    const accepted=game.mobility.helmetTask;
    game=acceptHelmetTask(game);save();
    setPanel({kind:accepted?'helmet-read':'helmet-task',id:value,back:{kind:'scooter',id:value}});
  } else if (name==='helmet-read') {
    setPanel({kind:'helmet-read',id:value,back:{kind:'scooter',id:value}});
  } else if (name==='helmet-get') {
    game=collectHelmet(game);save();openScooter(value);
  } else if (name==='unsafe-intro') {
    setPanel({kind:'unsafe-intro',id:value,back:{kind:'scooter',id:value}});
  } else if (name==='ride-helmet'||name==='ride-unsafe') startScooter(name==='ride-helmet');
  else if (name==='patrol-read') {
    game=acknowledgePatrol(game);save();setPanel({kind:'card',id:'pm'});
  } else if (name==='scooter-rules') {
    if (!game.cards.includes('pm')) {game={...game,cards:[...game.cards,'pm']};save();}
    setPanel({kind:'card',id:'pm',back:{kind:'scooter',id:panel.id}});
  }
  else if (name==='view-card') {
    if(!game?.cards.includes(value)||!cardsFor(game)[value]||episodeCardLocked(game,value))return;
    if (value!==quests.rent.card||['notebook-records','card'].includes(panel.kind)||panel.tab==='dex'&&settlementOf(game)) setPanel({kind:'card',id:value,back:panel});
    else if (game.rentCheck.noticeRead) continueRentCheck();
    else showRentRumor();
  }
  else if (name==='memento') setPanel({kind:'room',memory:({notice:'입주할 때 챙기던 종이가 남았다.',prints:'상담을 마치고 다시 꺼내 본 시험 촬영 사진.',frame:'영화 약속을 하던 날의 웃음.',sticker:'셋이서 다음 기수를 기다리기로 했다.'})[value]});
});

sheet.addEventListener('load',event=>{
  if(event.target.matches('.office-art img')) {
    const {naturalWidth,naturalHeight}=event.target;
    event.target.parentElement.style.setProperty('--office-ratio',naturalWidth/naturalHeight);
  }
},true);
sheet.addEventListener('error',event=>{
  if(event.target.matches('.office-art img'))settlementFlow.action('office-unavailable');
},true);

function finishCard() {
  if (pendingLevel) { pendingLevel=false;setPanel({kind:'level'}); }
  else afterReward();
}

sheet.addEventListener('input',event=>{
  if(event.target.matches('[data-sound-volume]')) {
    audio.setVolume(event.target.dataset.soundVolume,event.target.valueAsNumber);syncSoundControls();
  }
  else if(event.target.form?.id==='friend-survey')friendTest?.answer(Object.fromEntries(new FormData(event.target.form)));
  else if (event.target.matches('[data-finance]')) refreshFinanceInput(event.target);
  else if (event.target.form?.id==='identity') {
    refreshIdentity(event.target.form);
    $('#place').textContent=locationTitle();
  }
});
function hanmadiAction(action,value) {
  if(action==='hanmadi-open'&&panel.kind==='real-open-results'&&hanmadiAfterEnding(game)) {
    const back=panel.back?.section==='hanmadi'?panel.back.back:panel;
    setPanel({kind:'phone',tab:'future',section:'hanmadi',back,hanmadiFromBenefits:back?.kind==='real-open-results'});
    return;
  }
  if(panel.kind!=='phone'||panel.section!=='hanmadi')return;
  const choice=panel.hanmadi;
  if(action==='hanmadi-list')setPanel({...panel,hanmadi:null});
  else if(action==='hanmadi-issue'&&findHanmadiIssue(value))setPanel({...panel,hanmadi:{issueId:value}});
  else if(action==='hanmadi-side'&&findHanmadiSide(findHanmadiIssue(choice?.issueId),value)) {
    setPanel({...panel,hanmadi:{issueId:choice.issueId,sideId:value}});
    sheet.querySelector('[data-action="hanmadi-side"][aria-pressed="true"]')?.focus({preventScroll:true});
  } else if(action==='hanmadi-preset'&&/^[0-2]$/.test(value)) {
    const result={...choice,presetIndex:Number(value)};
    if(hanmadiCard(result))setPanel({...panel,hanmadi:result});
  } else if(action==='hanmadi-share')shareHanmadi();
  else if(action==='hanmadi-benefits'&&hanmadiCard(choice)) {
    if(panel.hanmadiFromBenefits)setPanel(panel.back);
    else openRealBenefits(true,panel);
  }
}

async function shareHanmadi() {
  const active=panel,data=hanmadiShare(active.hanmadi,location.href);
  if(!data)return;
  if(navigator.share) {
    try {await navigator.share(data);return;}
    catch(error) {if(error.name==='AbortError')return;}
  }
  if(panel!==active)return;
  const status=sheet.querySelector('.friend-copy-status'),field=sheet.querySelector('.friend-copy-text');
  if(await copyIntoPanel(`${data.text}\n${data.url}`,'한마디와 링크를 복사했어요.')&&panel===active) {
    field.hidden=true;
    sheet.querySelector('[data-action="hanmadi-share"]')?.focus({preventScroll:true});
    setTimeout(()=>{if(status.isConnected&&status.textContent==='한마디와 링크를 복사했어요.')status.hidden=true;},3200);
  }
}

function openRealBenefits(yes,back=panel.back) {
  const settings=settlementOf(game)?.realOpen;
  if(settlementOf(game)&&panel.kind==='real-open-intro'&&!settings?.seen) {
    game=settlementPatch(game,{realOpen:{...settings,seen:true}});
    save({quietFeedback:true});
  }
  setPanel(yes?{kind:'real-open-results',back}:back??null);
}

sheet.addEventListener('change',event=>{
  if(event.target.id==='aid-band'&&panel?.kind==='aid-story') {
    const scroll=sheet.firstElementChild.scrollTop,compareOpen=sheet.querySelector('.aid-scenarios')?.open;
    aidAction('band',event.target.value,{compareOpen});
    sheet.firstElementChild.scrollTop=scroll;
    sheet.querySelector('#aid-band')?.focus({preventScroll:true});
    return;
  }
  const wallBenefits=panel?.kind==='wall-story'&&game.chapterThree.scene==='benefits';
  if(event.target.form?.id!=='real-open-options'||panel?.kind!=='real-open-results'&&!wallBenefits)return;
  const {name,value}=event.target;
  if(!realOpenInputs[name]?.options.includes(value))return;
  if(name==='income')game={...game,personal:normalizeProfile({...game.personal,householdBand:value})};
  else if(settlementOf(game))game=settlementPatch(game,{realOpen:{...settlementOf(game).realOpen,[name]:value}});
  save({quietFeedback:true});
  const top=panelScroller().scrollTop;
  setPanel(panel);
  panelScroller().scrollTop=top;
  sheet.querySelector(`#real-open-options [name="${name}"]`)?.focus({preventScroll:true});
});

sheet.addEventListener('submit',event=>{
  if(event.target.id==='wage-calculator'&&panel?.wageOpen) {
    event.preventDefault();
    const wageInputs=Object.fromEntries(new FormData(event.target));
    const wageResult=calculateWages(wageInputs.wage,wageInputs.hours);
    if(!wageResult.error) {
      try {safeStorage()?.setItem(wageCalculatorKey,JSON.stringify(wageInputs));}
      catch {}
    }
    setPanel({...panel,wageInputs,wageResult});
    sheet.querySelector('#wage-calculator :is([role="alert"],dl)')?.scrollIntoView({block:'nearest'});
    return;
  }
  if(event.target.id==='save-import-form') {
    event.preventDefault();loadBackup(event.target);return;
  }
  if(event.target.id==='friend-survey'&&friendTest) {
    event.preventDefault();
    friendTest.answer(Object.fromEntries(new FormData(event.target)));
    copyIntoPanel(friendReport(friendTest.data),'결과를 복사했어요. 카톡에 붙여 넣을 수 있어요.');return;
  }
  if(event.target.id==='rent-income') {
    event.preventDefault();
    answerRent(readFinanceAmount(event.target.elements.monthlyIncome));return;
  }
  if(event.target.id==='rent-age') {
    event.preventDefault();
    const age=event.target.elements.age.valueAsNumber;
    answerRent(Number.isNaN(age) ? null : age);return;
  }
  if(event.target.id==='edit-finances') {
    event.preventDefault();
    const license=rideType() ? game.personal.license : event.target.elements.license.value;
    game={...game,personal:normalizeProfile({...game.personal,...readFinances(event.target,game.personal),license,
      householdBand:event.target.elements.householdBand?.value??game.personal.householdBand})};
    save();setPanel({kind:'phone',tab:'messages'});return;
  }
  if(event.target.id==='edit-profile') {
    event.preventDefault();
    const personal=normalizeProfile(readProfile(event.target,game.personal));
    game={...game,personal,brain:{...game.brain,profile:{...game.brain.profile,name:personal.name,age:personal.age,region:personal.region,face:personal.face}}};
    save();setPanel(panel.back);return;
  }
  if(event.target.id!=='identity')return;
  event.preventDefault();
  beginChapterOne(readProfile(event.target));
});

function beginChapterOne(profile) {
  friendTest?.newChapterOne();
  game=startSettlement(activateDiary(startChapter({profile,seed:crypto.getRandomValues(new Uint32Array(1))[0],date:today()})));
  selectAlleyEpisode('housing');
  setSettlementStart();
  initializePatrols();placeLandlord();
  stampMorning();addPlayer(game.personal);save();hud();updateGuide();
  if(!demoMode&&useAidStory&&gameplayHelp.scene.unseenHome())setPanel({kind:'phone',tab:'future',section:'home',entryHome:true});
  else settlementFlow.resume();
}

function loadBackup(form) {
  const raw=backupText(form.elements.backup.value);
  const imported=readSave(raw);
  const error=form.querySelector('.save-import-error');
  if(!imported) {
    error.hidden=false;error.textContent='백업 코드를 읽을 수 없어요. 코드 전체를 확인해 주세요.';return;
  }
  try {
    const storage=safeStorage();
    if(!storage)throw new Error('Storage unavailable');
    storage.setItem(key,needsSettlementRestart(raw)||(key==='teum.chapter1.v1'&&isPreviousSave(raw))?raw:writeSave(imported));
  }
  catch {error.hidden=false;error.textContent='이 기기에 저장할 수 없어요.';return;}
  location.reload();
}

function resetSave() {
  if(demoMode){location.reload();return;}
  parkedStoryPhone=null;
  try {
    const storage=safeStorage();
    if(!storage)throw new Error('Storage unavailable');
    storage.removeItem(key);
    storage.removeItem(alleyEpisodeKey);
    if(panel.kind!=='save-upgrade')storage.removeItem(wageCalculatorKey);
  }
  catch {setPanel({...panel,message:'이 기기의 저장 공간을 열 수 없어요.'});return;}
  if(previewChapterTwo) {
    const next=new URL(location.href);next.searchParams.delete('preview');location.replace(next.href);
    return;
  }
  pausedInvestigation=null;
  alleyRoom=null;alley.clear();
  game=null;selectedAlleyEpisode='housing';
  rememberHousingLesson(0);
  setPanel(null);
  hideRoadOffer();clearTimeout(roadAnswerTimer);arrivals.reset();
  livePhoneBanners.reset();
  needsSaveRecovery=false;saveUpgradePending=false;view='inside';outsideView='overhead';place='home';
  townTilt=shoulderTilt=null;roomTilt=defaultPitch;orbitVelocity=tiltVelocity=0;lastLookPress=null;
  phoneNotice=null;lastMessageSignature=null;exitTransition.stop();roomActionArrival=null;
  impactSpeech.hidden=true;delete root.dataset.impact;
  root.removeAttribute('data-seoul');
  roomOpen=false;roomThird=false;roomTarget=null;roomNear='';
  pendingLevel=false;pendingDiaryRewrite='';busTrip=null;busExitTarget=null;impact=null;running=false;meters=0;
  walkPath=[];guide='';routeCache=null;guidanceConnection=null;priorNear='';angleSnap=true;
  position.set(byPlace.home.doorX,0,byPlace.home.doorZ);
  addPlayer(defaultProfile());sceneFor('home');hud();updateGuide();
  setPanel({kind:'identity'});
}

function friendShareUrl() {
  if(!['https:','http:'].includes(location.protocol))return '';
  return location.href;
}

function reportCopyStatus(text) {
  const status=sheet.querySelector('.friend-copy-status');
  if(status){status.textContent=text;status.hidden=false;}
}

function endingShareText() {
  const third=game.chapterThree?.phase==='ending';
  const first=settlementOf(game)&&!game.chapterTwo;
  if(isSecondV2(game)&&!third)return secondStory.s5_ending.shots.find(shot=>shot.type==='grade_card').share_text;
  const score=first?`\n1장 등급 ${settlementRank(game)} · 미래 안정도 ${settlementStability(game)}%`:'';
  return `틈 · 3년 뒤의 나 · ${third?seoulEndingName(game):storyEnding(game)}${score}\n${third?game.chapterThree.line:'다음 일기는 네가 열어 봐.'}`;
}

async function copyIntoPanel(text,success) {
  const field=sheet.querySelector('.friend-copy-text');
  if(!field)return;
  const copied=await copyText(text,field);
  if(field.isConnected)reportCopyStatus(copied?success:'아래 글을 길게 눌러 복사해 주세요.');
  return copied;
}

surface.addEventListener('pointerdown',event=>{
  const mode=orbitMode();
  if(!mode||event.pointerType==='mouse'&&event.button!==0)return;
  const at={x:event.clientX,y:event.clientY};
  cameraTouches.set(event.pointerId,at);
  surface.setPointerCapture(event.pointerId);
  orbitVelocity=tiltVelocity=0;
  if(cameraTouches.size===1)gesture={id:event.pointerId,mode,...at,last:at,time:event.timeStamp,drag:false,yawSpeed:0,tiltSpeed:0};
  if(cameraTouches.size===2) {
    const [a,b]=cameraTouches.values();
    pinch={length:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),zoom};
    gesture=null;
  }
});
surface.addEventListener('pointermove',event=>{
  const mode=orbitMode();
  if(!mode||!cameraTouches.has(event.pointerId))return;
  cameraTouches.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pinch&&cameraTouches.size===2) {
    const [a,b]=cameraTouches.values();
    setZoom(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.length,true);
    return;
  }
  if(gesture?.id!==event.pointerId||gesture.mode!==mode)return;
  gesture.drag||=Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>9;
  if(gesture.drag) {
    const dx=event.clientX-gesture.last.x,dy=event.clientY-gesture.last.y,seconds=(event.timeStamp-gesture.time)/1000;
    const turn=orbitTurn(mode);
    const next=orbitDrag({width,turn},dx,seconds);
    if(!roomOpen)orbitTravel+=Math.abs(next.turn-turn);
    setOrbitTurn(mode,next.turn);gesture.yawSpeed=next.velocity;
    if(dy&&mode!=='near-room') {
      const nextTilt=tiltDrag(orbitTilt(mode),dy,height,seconds,mode==='room'?roomPitchRange:townPitchRange);
      setOrbitTilt(mode,nextTilt.pitch);gesture.tiltSpeed=nextTilt.velocity;
    } else {
      gesture.tiltSpeed=0;
    }
    gesture.last={x:event.clientX,y:event.clientY};gesture.time=event.timeStamp;
  }
});
surface.addEventListener('pointerup',event=>{
  cameraTouches.delete(event.pointerId);
  if(pinch){if(!cameraTouches.size)pinch=null;return;}
  if(gesture?.id!==event.pointerId)return;
  const {drag,yawSpeed,tiltSpeed,time,mode}=gesture;gesture=null;
  if(orbitMode()!==mode)return;
  if(drag) {
    const coast=!reduced.matches&&event.timeStamp-time<100;
    orbitVelocity=coast?yawSpeed:0;tiltVelocity=coast?tiltSpeed:0;
    if(game&&orbitTravel-orbitLessonStart>=Math.PI*3)tutorialMark('turned');
    return;
  }
  if(view==='inside'&&!roomOpen||panel)return;
  const b=surface.getBoundingClientRect();pointer.set((event.clientX-b.left)/width*2-1,1-(event.clientY-b.top)/height*2);
  ray.setFromCamera(pointer,camera);
  const clicked=ray.ray.intersectPlane(floor,new T.Vector3());
  if(clicked){
    if(roomOpen)roomTarget={x:T.MathUtils.clamp(clicked.x,-1.93,1.93),z:T.MathUtils.clamp(clicked.z,-1.07,2.13)};
    else beginWalk({x:clicked.x,z:clicked.z});
  }
});
for(const type of ['pointercancel','lostpointercapture'])surface.addEventListener(type,event=>{
  if(!cameraTouches.delete(event.pointerId))return;
  if(gesture?.id===event.pointerId)gesture=null;
  if(!cameraTouches.size)pinch=null;
});

function aimInRoom(event) {
  const box=surface.getBoundingClientRect();
  pointer.set((event.clientX-box.left)/width*2-1,1-(event.clientY-box.top)/height*2);
  ray.setFromCamera(pointer,camera);
  const point=ray.ray.intersectPlane(floor,projected);
  return point?cellUnder(point.x,point.z):null;
}

surface.addEventListener('click',event=>{
  if(panel?.kind!=='depth-decor'||!roomScene)return;
  const cell=aimInRoom(event);
  const hit=ray.intersectObjects(roomScene.userData.items,true).find(({object})=>object!==object.parent.userData.rim);
  if(panel.placing&&cell!==null){roomCell=cell;depthAction('grid',cell);}
  else if(hit)depthAction('pick-furniture',hit.object.parent.userData.furniture);
});
surface.addEventListener('pointermove',event=>{
  if(panel?.kind==='depth-decor'&&panel.placing&&event.pointerType==='mouse')roomCell=aimInRoom(event);
});
function setStick(event) {
  const b=joystick.getBoundingClientRect();stick.set((event.clientX-b.left-b.width/2)/22,(event.clientY-b.top-b.height/2)/22).clampLength(0,1);
  joystick.firstElementChild.style.transform=`translate(${stick.x*20}px,${stick.y*20}px)`;
}
function resetStick() {
  if(stickId!==undefined&&joystick.hasPointerCapture(stickId))joystick.releasePointerCapture(stickId);
  stickId=undefined;stick.set(0,0);joystick.firstElementChild.style.transform='';
}
joystick.addEventListener('pointerdown',event=>{if(panel||view==='inside'&&!roomOpen||stickId!==undefined)return;stickId=event.pointerId;joystick.setPointerCapture(stickId);setStick(event);});
joystick.addEventListener('pointermove',event=>{if(!panel&&event.pointerId===stickId)setStick(event);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(type,event=>{if(event.pointerId===stickId)resetStick();});

root.addEventListener('pointerdown',audio.unlock,{capture:true,passive:true});
root.addEventListener('pointerup',audio.unlock,{capture:true,passive:true});
root.addEventListener('pointerup',audio.unlock,{capture:true,passive:true});
window.addEventListener('keydown',audio.unlock,{capture:true});

window.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const id=event.key.toLowerCase();
  if(isAlleyPanel(panel)&&alley.key(id,true)){event.preventDefault();return;}
  if(seoulFlow.key(id,true)){event.preventDefault();return;}
  if(panel){
    if(panel.kind==='depth-decor'&&panel.placing&&['arrowup','arrowdown','arrowleft','arrowright','enter'].includes(id)&&
      (id!=='enter'||event.target===sheet.querySelector('.panel'))) {
      const delta={arrowup:-5,arrowdown:5,arrowleft:-1,arrowright:1}[id];
      if(delta!==undefined)roomCell=T.MathUtils.clamp((roomCell??7)+delta,0,14);
      else depthAction('grid',roomCell??7);
      event.preventDefault();return;
    }
    if(id==='escape'&&phoneMode(panel,authoredPhoneMode)&&!gameplayHelp.scene.visible())closeFuturePhone();
    else if(id==='escape'&&panel.kind!=='identity'&&panel.kind!=='key')closePanel();
    if(id==='tab') {
      const focusable=[...sheet.querySelectorAll('button,select,input,textarea,summary,a,.story-screen-scroll')]
        .filter(item=>!item.disabled&&item.getClientRects().length);
      const edge=event.shiftKey?focusable[0]:focusable.at(-1);
      if (document.activeElement===edge) {event.preventDefault();(event.shiftKey?focusable.at(-1):focusable[0])?.focus();}
    }
    return;
  }
  if(event.target instanceof HTMLButtonElement&&(id===' '||id==='enter'))return;
  if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(id)){if(view!=='inside'||roomOpen)keyboard.add(id);}
  else if(id===' '||id==='enter'){
    if (rideType()==='bus') showBusWindow();
    else if (rentalLabels[rideType()]) requestRentalStop();
    else {
      const close=closeTarget(),door=nearbyDoor(),rack=nearbyRental('scooter'),stop=nearSite(busStops),bike=nearbyRental('bike');
      const [parked]=nearParked();
      if (parked&&!roomOpen&&view!=='inside')remountRental(parked[0]);
      else if (close) interactWith(close.target);
      else if (door) enter(door.id);
      else if (stop) setPanel({kind:'bus-stop',id:stop.id});
      else if (bike&&available(game,'travel')&&!game.mobility.parked?.bike) setPanel({kind:'bike-rental',id:bike.id});
      else if (rack) openScooter(rack.id);
    }
  }
  else if(id==='escape'&&view==='inside')leave(roomOpen);else return;
  event.preventDefault();
});
window.addEventListener('keyup',event=>{
  const key=event.key.toLowerCase();
  if(isAlleyPanel(panel))alley.key(key,false);
  seoulFlow.key(key,false);keyboard.delete(key);
});
window.addEventListener('blur',()=>seoulFlow.clearsKeys());
window.addEventListener('blur',()=>{keyboard.clear();alley.resetInput();});
window.addEventListener('pagehide',()=>{friendTest?.chapterOne(null);enforcement=null;audio.backgrounded(true);save();});
window.addEventListener('pageshow',()=>audio.backgrounded(document.hidden||introTrailer.opened));
document.addEventListener('visibilitychange',()=>{
  fpsOrigin=0;fpsFrames=0;
  busTrip?.presentation.pause();seoulFlow.pauseRide();
  if(document.hidden)enforcement=null;
  recordChapterOne();
  audio.backgrounded(document.hidden||introTrailer.opened);
});
if(friendTest) {
  const reportError=message=>{
    const profile=game?.personal, amounts=[profile?.monthlyIncome,profile?.assets].filter(Number.isFinite);
    const privateValues=[profile?.name,...amounts,...amounts.map(value=>value.toLocaleString('ko-KR'))];
    friendTest.error(message,currentScreen(),privateValues);
  };
  window.addEventListener('error',event=>{if(event.message)reportError(event.error?.message??event.message);});
  window.addEventListener('unhandledrejection',event=>reportError(event.reason?.message??event.reason));
  for(const type of ['pointerdown','keydown','wheel','scroll'])root.addEventListener(type,friendTest.activity,{capture:true,passive:true});
  document.addEventListener('visibilitychange',friendTest.activity);
  setInterval(()=>{if(!document.hidden){recordScreen();friendTest.checkIdle();}},1000);
}
root.addEventListener('pointerdown',()=>{lastInput=performance.now();},{capture:true});
window.addEventListener('keydown',()=>{lastInput=performance.now();},{capture:true});
const chapterFlow=createChapterTwoFlow({
  state:()=>game,
  commit(next,{quietFeedback=false}={}){
    if(next===game)return false;
    const phaseChanged=game.chapterTwo?.phase!==next.chapterTwo?.phase;
    const newStreet=game.chapterTwo?.street.pending!==next.chapterTwo?.street.pending;
    const diary=updateDiaryAfterChapterTwo(game,next);
    game=diary.state;
    if(diary.rewritten)pendingDiaryRewrite=diary.rewritten;
    if(phaseChanged)guide=chapterTwoObjective(game)?'objective':'';
    save({quietFeedback});
    if(phaseChanged||newStreet){hud();updateGuide();}
    return true;
  },
  transient:next=>{game=next;},
  panel:setPanel,say,glitch:showGlitch,method:()=>rideType()??'walk',
  streetImpact:(commit,finish,cost)=>startImpact({commit,finish,cost}),
  startCommuteDay(){
    outsideView='overhead';view='inside';place='home';walkPath=[];priorNear='';
    place=housingPlace(game.personal);
    position.set(byPlace[place].doorX,0,byPlace[place].doorZ);
    sceneFor(place);angleSnap=true;save();hud();updateGuide();
  },
  guideCommute(method){
    setPanel(null);
    if(view==='inside')leave();
    const points=method==='bus'?busStops:method==='scooter'?scooterRacks:null;
    const nearest=points?.toSorted((a,b)=>where(a,position.x,position.z)-where(b,position.x,position.z))[0];
    guide=nearest?`${method==='bus'?'bus':'rack'}:${nearest.id}`:'objective';
    updateGuide();setPanel({kind:'map'});
  },
  recover(){
    busTrip=null;busYielding=false;pendingMount=null;
    const safe=sidewalkPoint(position.x,position.z,8,true);
    if(safe)setWalkPosition(safe.x,safe.z);
    angleSnap=true;roadSeconds=0;recoveryUntil=performance.now()+9000;
    save();hud();updateGuide();
  },
  afterBlackout:callback=>{openingTimer=setTimeout(callback,1000);},
  focus:(action,value)=>sheet.querySelector(`[data-action="c2-${action}"][data-value="${CSS.escape(value)}"]`)?.focus({preventScroll:true}),
});
const seoulFlow=createSeoulFlow({
  get:()=>game,look:()=>playerLook,day:()=>seoulDayNumber(game),
  set:next=>{game=next;save();},
  baseline:()=>futureStory(game).meters,
  show:setPanel,panel:()=>panel,key:playKeySound,
  skipRides:()=>alwaysSkipRides,paintRide,revealRideArrival,
  card:(id,back)=>setPanel({kind:'card',id,back}),
  startThird:startThirdChapter,showThird:showThirdScene,arriveThird:()=>thirdAction('arrive'),
  updateMap:html=>{if(html){const mini=sheet.querySelector('.seoul-minimap');if(mini)mini.innerHTML=html;}},
});
function setSettlementStart() {
  const housing=housingKind(game.personal);
  game=housingPatch({...game,story:{...game.story,openingSeen:true,charged:true}},{intro:'done'});
  place=housing==='dorm'?housingPlace(game.personal):'';
  view=place?'inside':'overhead';
  angleSnap=true;mentorLeavingAt=0;hideRoadOffer();clearTimeout(roadAnswerTimer);
  const start=settlementStarts[housing];
  if(housing==='commute')loadHousingCut();
  if(place)position.set(start.x,0,start.z);
  else setWalkPosition(start.x,start.z);
}

function settlementGoal() {
  const phase=settlementOf(game)?.phase,goal=settlementDestinations[phase];
  if(!goal)return null;
  const spot={'walk-yuri':yuriMeet,'walk-mentor':mentorMeet,'walk-contract':contractEntry,'walk-office':officeEntry}[phase];
  return spot&&{...spot,...goal,settlement:true};
}

function settlementNear() {
  const goal=settlementGoal();
  if(useHousingAlley()&&alley.active?.episode==='housing')return alley.arriving===alley.active.target;
  return view!=='inside'&&!!goal&&where(goal,position.x,position.z)<1.65;
}

function settlementTalkLabel() {
  const phase=settlementOf(game).phase;
  if(phase==='walk-contract')return '계약 자리 들어가기';
  if(phase==='walk-office')return '민원 창구로';
  const {name}=settlementDestinations[phase];
  return name.length<=5?name+'에게 말 걸기':'말 걸기';
}

function settlementInContract() {
  if(!settlementActive(game))return false;
  const {phase,late,officeClues}=settlementOf(game);
  if(officeClues)return false;
  return /^(registry|rebut-|rebut1|clause)/.test(phase)||['sign','late','office-travel-choice'].includes(phase)||!late&&phase.startsWith('rebut2');
}

function manageSettlementScene(phase) {
  const housing=housingKind(game.personal);
  if(phase==='registry-result')feedback.dismiss();
  if(!useHousingAlley()&&['black','lock','diary','present','message','reply'].includes(phase)&&housing==='dorm'&&!roomOpen)
    enterPersonalRoom();
  if(phase==='commute-train'||phase==='commute-bus') {
    loadHousingCut();
    roomOpen=false;roomThird=false;place='';view='overhead';angleSnap=true;
    setWalkPosition(settlementStarts.commute.x,settlementStarts.commute.z);
  }
  if(phase==='office-journey') {
    roomOpen=false;roomThird=false;place='';view='overhead';angleSnap=true;
  }
  const destination=settlementInContract()?'home':
    phase==='office'||phase==='receipt'||phase==='ending'||settlementOf(game).late&&phase.startsWith('rebut2')?'office':'';
  if(!useHousingAlley()&&destination&&place!==destination) {
    if(destination==='office')setWalkPosition(officeEntry.x,officeEntry.z);
    roomOpen=false;roomThird=false;place=destination;view='inside';angleSnap=true;
    save({quietFeedback:true});
  }
  if(phase==='black'&&!reduced.matches)navigator.vibrate?.([70,100,70]);
  if(phase==='receipt') {
    audio.cut('tap');
    if(!reduced.matches)setTimeout(()=>{if(settlementOf(game)?.phase==='receipt')audio.cut('tap');},160);
  }
  priorNear='';hud();
}

function drawSettlementWalk(delta,elapsed,second=false) {
  const progress=second?performance.now()-panel.startedAt:settlementFlow.journeyMs();
  const {x,z,dx,dz,yx,yz,eye}=centerJourneyPose(progress,reduced.matches);
  position.set(x,groundHeight(x,z),z);
  player.root.rotation.y=Math.atan2(dx,dz);
  const companion=second?(taeoWalking??=createNeighborhoodCast(street,'taeo')):avatars.get('yuri');
  companion.root.visible=true;
  companion.root.position.set(yx,groundHeight(yx,yz),yz);
  companion.root.rotation.y=player.root.rotation.y;
  companion.animate(delta,elapsed,!reduced.matches);
  focus.set((x+yx)/2,position.y+.86,(z+yz)/2);
  setSettlementCamera(x+eye[0],position.y+eye[1],z+eye[2],48);
  const lines=sheet.querySelectorAll('[data-travel-line]');
  if(lines.length>1){
    const split=second?3500:centerJourney.secondLineAt;
    lines[0].hidden=progress>=split;lines[1].hidden=progress<split;
  }
  return true;
}

function setSettlementCamera(x,y,z,fov) {
  camera.position.set(x,y,z);
  keepOutdoorEyeClear();
  camera.lookAt(focus);
  if(camera.fov!==fov) {camera.fov=fov;camera.updateProjectionMatrix();}
  camera.updateMatrixWorld();
}

function frameMentorEncounter() {
  if(!panel||view==='inside'||!['mentor','taeo'].includes(settlementOf(game)?.phase))return false;
  focus.set(mentorPoint.x+.45,position.y+1.10,mentorPoint.z-.63);
  setSettlementCamera(mentorPoint.x-.2,position.y+5.4,mentorPoint.z+8.4,58);
  player.root.rotation.y=Math.atan2(mentorPoint.x-position.x,mentorPoint.z-position.z);
  return true;
}

function updateSettlementRoadSpots(phase,now) {
  const ids=roadSpotsForLeg[phase];
  if(roadOffer&&(phase!==roadOffer.phase||now>=roadOffer.until||panel))hideRoadOffer();
  if(!ids||roadOffer||panel||document.hidden||view==='inside')return;
  const {mentorSeen,roadSpots,roadInbox}=settlementOf(game);
  const id=ids.find(id=>{
    const matches=key=>canonicalRoadId(key)===id;
    if(roadSpots?.some(matches)||roadInbox?.some(matches)||id==='spot_store_flyer'&&!mentorSeen)return false;
    const anchor=settlementSpots[id].anchor??alleyTipAnchor;
    return where(anchor,position.x,position.z)<=roadSpotRadius;
  });
  if(!id)return;
  game=queueRoadSpots(game,[id]);
  save({quietFeedback:true});
  roadOffer={id,phase,until:now+roadOfferMs};
  roadFlyerButton.lastElementChild.textContent=settlementSpots[id].button;
  roadFlyerButton.dataset.roadOffer=id;
  roadFlyerButton.style.setProperty('--offer-duration',roadOfferMs+'ms');
  roadFlyerButton.hidden=false;
  try {navigator.vibrate?.(28);}catch { /* Haptics are optional. */ }
}

function updateSettlementWorld(delta,elapsed,now) {
  const phase=settlementOf(game)?.phase;
  const active=settlementActive(game),yuri=avatars.get('yuri').root;
  const [yx,yy,yz]=points.yuri.at;
  if(phase!=='office-journey') {
    const waiting=phase==='walk-yuri'||phase==='yuri';
    if(waiting) {
      yuri.position.set(yuriPoint.x,groundHeight(yuriPoint.x,yuriPoint.z),yuriPoint.z);
      yuri.rotation.y=Math.atan2(position.x-yuriPoint.x,position.z-yuriPoint.z);
    } else if(active&&settlementOf(game).choice&&storyYuriRest)
      yuri.position.set(storyYuriRest.x,groundHeight(storyYuriRest.x,storyYuriRest.z),storyYuriRest.z);
    else yuri.position.set(yx,yy,yz);
  }
  permanentStreet[0].x=yuri.position.x;permanentStreet[0].z=yuri.position.z;
  if(active) {
    avatars.get('landlord').root.visible=false;
    avatars.get('neighbor').root.visible=false;
  }
  const spot=mentorPoint;
  storeFlyerPole??=active?settlementFlyerPole(street,spot.x-.62,spot.z-.65):null;
  const centerAnchor=settlementSpots.spot_center_flyer.anchor;
  centerFlyerPole??=active?settlementFlyerPole(street,centerAnchor.x,centerAnchor.z+.68):null;
  if(storeFlyerPole)storeFlyerPole.visible=!!settlementOf(game);
  if(centerFlyerPole)centerFlyerPole.visible=!!settlementOf(game);
  alleyTipBoard??=active?settlementTipBoard(street,alleyTipAnchor.x,alleyTipAnchor.z+2):null;
  if(alleyTipBoard)alleyTipBoard.visible=!!settlementOf(game);
  const leaving=mentorLeavingAt&&now-mentorLeavingAt<1350;
  if(phase==='walk-mentor'||phase==='mentor'||leaving) {
    mentor??=createSettlementMentor(street);
    const retreat=leaving?(now-mentorLeavingAt)/1000:0;
    const x=spot.x-retreat*.06,z=spot.z+retreat*.97;
    mentor.root.position.set(x,groundHeight(x,z),z);
    mentor.root.rotation.y=leaving?1.04:Math.atan2(position.x-x,position.z-z);
    mentor.root.visible=true;
    mentor.animate(delta,elapsed,!!leaving,phase==='mentor');
  } else if(mentor)mentor.root.visible=false;
  if(active&&phase==='walk-mentor'&&!panel&&settlementNear()) {
    setWalkPosition(mentorTalkPosition.x,mentorTalkPosition.z);
    settlementFlow.arrive();
    settlementPin.hidden=true;
    return;
  }
  updateSettlementRoadSpots(phase,now);
}

function placeSettlementMarker() {
  const goal=settlementGoal();
  if(!goal||view==='inside'||panel||exitTransition.active){settlementPin.hidden=true;return;}
  const phase=settlementOf(game).phase;
  const actor=phase==='walk-mentor'?mentor?.root:phase==='walk-yuri'?avatars.get('yuri').root:null;
  const position=actor?.position;
  const projected=position?settlementPoint.set(position.x,position.y+(actor.userData.actorHeight??1.9)*actor.scale.y+.22,position.z):
    settlementPoint.set(goal.x,groundHeight(goal.x,goal.z)+goal.y,goal.z);
  projected.project(camera);
  settlementPin.hidden=projected.z< -1||projected.z>1||Math.abs(projected.x)>.86||Math.abs(projected.y)>.76;
  if(!settlementPin.hidden) {
    settlementPin.style.left=`${(projected.x+1)*50}%`;
    settlementPin.style.top=`${(1-projected.y)*50}%`;
    settlementPin.setAttribute('aria-label',(phase==='walk-mentor'?settlementMentorName:goal.name)+' · '+settlementTalkLabel());
  }
}

const settlementPoint=new T.Vector3();
function settlementCutInDismiss(){
    const card=sheet.querySelector('.rebut-cutin');
    if(!card)return;
    const restoreFocus=card.contains(document.activeElement);
    card.remove();
    if(restoreFocus)(sheet.querySelector('.rebut-lower .primary:not(:disabled), .rebut-statement[aria-expanded="true"]')??
      sheet.querySelector('.panel'))?.focus({preventScroll:true});
}
function settlementImpact() {
  if(reduced.matches)return;
  const active=panel;
  root.style.setProperty('--rebut-glass-time',glassMs+'ms');
  freezeUntil=performance.now()+flashMs;
  audio.rebuttalImpact();
  setTimeout(()=>{
    if(panel!==active)return;
    audio.rebuttalGlass();
    try {navigator.vibrate?.(35);}catch { /* Haptics are optional. */ }
  },flashMs);
}

let thirdTimer,thirdCutInTimer;
function showThirdScene(options={}) {
  clearTimeout(thirdTimer);
  const scene=thirdView(game),data=game.chapterThree,round=thirdViewRound(game);
  if(scene.id==='opening/walk'){seoulFlow.resume();return;}
  const travel=scene.type==='walk';
  const seoulArea=scene.id.startsWith('house/')?'sillim':scene.id.startsWith('intern/')?'yeouido':null;
  if(seoulArea)seoulFlow.requestGraphics();
  const kind=round?'settlement-rebuttal':travel?'settlement-travel':'settlement-scene';
  const next={kind,chapter:3,round,cards:thirdDeck,seoulArea,mandatory:scene.type!=='open_now',
    startedAt:travel?performance.now():null,...options};
  if(scene.type==='open_now'&&!data.benefitsOffered) {
    game=advanceThirdV2(game,'benefits-offered');save({quietFeedback:true});
    if(!settlementOf(game)?.realOpen?.seen){setPanel({kind:'real-open-intro',back:next});return;}
  }
  setPanel(next);hud();
  if(options.effect==='correct')settlementImpact();
  if(!travel)return;
  const advance=()=>{
    if(panel!==next)return;
    if(document.hidden){thirdTimer=setTimeout(advance,500);return;}
    thirdAction('next');
  };
  thirdTimer=setTimeout(advance,scene.duration_seconds*1000);
}

function thirdAction(name,value) {
  if(!isThirdV2(game))return;
  if(name==='rebuttal-dismiss-cutin') {
    clearTimeout(thirdCutInTimer);settlementCutInDismiss();return;
  }
  const before=game.chapterThree,round=thirdViewRound(game),next=advanceThirdV2(game,name,value);
  if(next===game)return;
  game=next;save({quietFeedback:true});
  const after=game.chapterThree;
  const hit=name==='rebuttal-submit'&&after.rebuttal.mode==='result';
  let cutIn;
  if(hit&&after.rebuttal.trust<before.rebuttal.trust) {
    const count=after.rebuttal.trust;
    cutIn=count?round?.trustCutIn?.[thirdRules.trust.start-count-1]:round?.trustOnZero?.match(/"([^"]+)"/)?.[1];
    clearTimeout(thirdCutInTimer);thirdCutInTimer=setTimeout(settlementCutInDismiss,2500);
  }
  const effect=hit?after.rebuttal.verdict:undefined;
  showThirdScene({effect,cutIn});
}

function startThirdChapter() {
  if(isAidChapter(game))return;
  if(game.chapterTwo?.phase!=='complete'&&isSecondV2(game))game=completeSecondV2(game);
  if(game.chapterTwo?.phase!=='complete')return;
  if(!isThirdV2(game)) {
    game=startThirdV2(game,futureStory(game).meters);
    stopSafeTrip();guide='';save({quietFeedback:true});
  }
  showThirdScene();
}

async function shareThirdPhone(copy=false) {
  if(!isThirdV2(game)||thirdView(game).type!=='handoff')return;
  const url=cleanHandoffUrl(location.href),text=finalShareText(game),active=panel;
  if(!url)return;
  if(!copy&&navigator.share) {
    try {
      await navigator.share({title:'틈',text,url});
      if(panel===active)thirdAction('handoff-done');
      return;
    } catch(error) {
      if(error.name==='AbortError')return;
    }
  }
  if(panel!==active)return;
  if(await copyIntoPanel(text+'\n'+url,'공유 링크를 복사했어요.')&&panel===active) {
    thirdAction('handoff-done');
    feedback.announce('공유 링크를 복사했어요.','story',{hold:2500});
  }
}

let secondTravelTimer,secondCutInTimer;
function showSecondScene(options={}) {
  clearTimeout(secondTravelTimer);
  const scene=secondView(game),data=game.chapterTwo,round=secondViewRound(game);
  let kind='settlement-scene',storyScene=scene;
  if(scene.type==='lockscreen')kind='settlement-intro';
  if(round)kind='settlement-rebuttal';
  if(scene.type==='investigate')kind='c2-payslip';
  if(scene.type==='pay-result')kind='c2-payslip-result';
  if(scene.type==='commute-result') {
    const result=secondStory.s3_commute.choice.find(option=>option.id===data.commute);
    if(data.commute==='keep') {
      if(view==='inside')leave(true);
      setPanel({kind:'c2-accident',chapter:2,mandatory:true,recordText:result.result});
      return;
    }
    storyScene={...scene,type:'walk',to:'출근길 · 틈새마트',lines:[]};
  }
  if(storyScene.type==='walk')kind='settlement-travel';
  const travel=kind==='settlement-travel',busCut=travel&&data.commute==='bus'&&scene.type==='commute-result';
  if(travel) {
    roomOpen=false;roomThird=false;place='';view='overhead';
    if(busCut)loadHousingCut();
  } else if(scene.id.startsWith('store/')||scene.id.startsWith('payday/')) {
    if(place!=='cornerShop'||view!=='inside') {
      const door=approaches.cornerShop;
      roomOpen=false;roomThird=false;place='cornerShop';view='inside';
      if(door)setWalkPosition(door.x,door.z);
      sceneFor(place);angleSnap=true;
    }
  } else if(scene.id.startsWith('opening/')) {
    if(!roomOpen)enterPersonalRoom();
  } else if(view==='inside'&&!scene.id.startsWith('ending/'))leave(true);
  setPanel({kind,chapter:2,round,cards:secondDeck,storyScene,mandatory:data.phase!=='complete',
    startedAt:travel?performance.now():null,busCut,...options});
  if(options.effect==='correct')settlementImpact();
  if(!travel){hud();return;}
  const active=panel;
  const advance=()=>{
    if(panel!==active)return;
    if(document.hidden){secondTravelTimer=setTimeout(advance,500);return;}
    secondAction('next');
  };
  secondTravelTimer=setTimeout(advance,storyScene.duration_seconds*1000);
  hud();
}

function secondAction(name,value) {
  if(name==='rebuttal-dismiss-cutin') {
    clearTimeout(secondCutInTimer);settlementCutInDismiss();return;
  }
  const before=game.chapterTwo,next=advanceSecondV2(game,name,value);
  if(next===game)return;
  game=next;save({quietFeedback:true});
  const after=game.chapterTwo;
  const hit=name==='rebuttal-submit'&&after.rebuttal.mode==='result';
  const effect=hit?after.rebuttal.verdict:undefined;
  let cutIn;
  if(hit&&after.rebuttal.trust<before.rebuttal.trust) {
    const trust=secondRules.trust;
    cutIn=after.rebuttal.trust?trust.on_loss[trust.start-after.rebuttal.trust-1]:trust.on_zero.match(/"([^"]+)"/)?.[1];
    clearTimeout(secondCutInTimer);secondCutInTimer=setTimeout(settlementCutInDismiss,2500);
  }
  showSecondScene({effect,cutIn});
}

function openWageCalculator() {
  const fromBank=panel.kind==='phone'&&panel.tab==='future'&&panel.section==='bank';
  const fromEnding=panel.chapter===2&&['ending/grade_card','ending/message','ending/chapter_card'].includes(game.chapterTwo?.scene);
  if(!fromBank&&!fromEnding)return;
  setPanel({...panel,wageOpen:true,wageInputs:savedWageInputs(safeStorage()),wageResult:null});
}

function closeWageCalculator() {
  const {wageOpen,wageInputs,wageResult,...back}=panel;
  setPanel(back);
  sheet.querySelector('[data-action="wage-open"]')?.focus({preventScroll:true});
}

function exploreAfterSecond() {
  const next=completeSecondV2(game);
  if(next===game&&freeChapter(game)!==2)return;
  game=next;
  if(view==='inside')leave(true);
  stopSafeTrip();walkPath=[];guide='';priorNear='';
  game=enterFreeTime(game);
  setPanel(null);save({quietFeedback:true});hud();updateGuide();
}

function nextChapterFromPhone() {
  const chapter=freeChapter(game);
  if(!chapter)return;
  if(rideType()){
    feedback.announce('탈것에서 내린 뒤 다음 장을 열어요.','story');
    return;
  }
  if(chapter===1)settlementFlow.action('start-two');
  else startThirdChapter();
}

function openEpisodeApp(id) {
  const category=categoryById[id];
  if(!category)return;
  if(!category.episode||id==='welfare') {
    setPanel({...panel,section:'category-'+id});
    return;
  }
  selectAlleyEpisode('housing');
  if(game.housingChapterTwo){showHousingChapterTwo();return;}
  if(game.housingRent) {
    if(game.housingRent.scene!=='done')showHousingRent();
    else setPanel({...panel,section:'gallery'});
    return;
  }
  if(isWallChapter(game)){showWall();return;}
  if(wallReady(game)){startWall();return;}
  if(game.chapterTwo&&game.chapterTwo.phase!=='complete'){startSecondChapter();return;}
  if(settlementFree(game)) {
    if(freeChapter(game))nextChapterFromPhone();
    else setPanel(null);
    return;
  }
  if(!settlementOf(game)){game=startSettlement(activateDiary(game));save();}
  if(settlementOf(game)?.phase==='lock')settlementFlow.action('next');
  else settlementFlow.resume();
}

function openHealthEpisode(back) {
  if(demoMode)return;
  selectAlleyEpisode('health');
  game=startHealthEpisode(game,healthGuide.value);save({quietFeedback:true});
  alleyRoom=null;
  const next={kind:'health-episode',back};
  if(smallMapEnabled&&healthAlleyTarget[game.health.phase])healthWalk(next);
  else setPanel(next);
}

function healthAction(name,value) {
  const {phase}=game.health;
  const show=options=>setPanel({...panel,object:null,notebook:false,notebookTab:undefined,notebookFocus:undefined,...options});
  const advance=(action,value,options)=>{
    const next=advanceHealthEpisode(game,action,value,healthGuide.value);
    if(next!==game){game=next;save({quietFeedback:true});}
    if(smallMapEnabled&&next.health.phase!==phase&&healthAlleyTarget[next.health.phase]) {
      healthWalk({...panel,object:null,notebook:false,...options});
    } else show(options);
  };
  if(name==='health-object') {
    const object=objectsInHealthRoom(phase).find(item=>item.id===value);
    if(!['room','result-room'].includes(phase)||!object)return;
    if(object.type==='view')advance('inspect',value,{object:value});
    else show({object:value});
  } else if(name==='health-paper-clue') {
    const object=healthObjects[panel.object];
    if(object?.rows?.some(row=>row.id===value&&row.clue))advance('inspect',object.id,{object:object.id});
  } else if(name==='health-paper-close')show();
  else if(name==='health-notebook')show({notebook:!panel.notebook});
  else if(name==='health-next') {
    if(phase==='handoff')setPanel(panel.back);
    else if(phase==='interruption')sendPhoneReply(sheet,sheet.querySelector('[data-phone-replies] [data-action="health-next"]').textContent,
      reduced.matches,()=>advance('next'));
    else advance('next');
  } else if(name==='health-book')advance('book',value);
  else {
    const action=name.slice('settlement-rebuttal-'.length);
    advance(action==='next'?'next-result':action,value);
  }
}

function checkFreeTemptation() {
  if(!game||panel||impact||safeTrip||rideType()||exitTransition.active||document.hidden||view==='inside'&&!roomOpen)return;
  const chapter=dueTemptation(game);
  if(chapter)setPanel({kind:'settlement-temptation',freeChapter:chapter,mandatory:true});
}

function answerFreeTemptation(choice) {
  if(panel.temptationChoice)return;
  const {freeChapter:chapter}=panel;
  const before=game,next=resolveTemptation(game,chapter,choice);
  if(next===before)return;
  const immunity=!before.titles.includes(immunityTitle)&&next.titles.includes(immunityTitle);
  game=next;save({quietFeedback:true});hud();
  setPanel({kind:'settlement-temptation',freeChapter:chapter,temptationChoice:choice,immunity});
}

function showAidScene(options={}) {
  const data=game.chapterTwo;
  if(data.phase==='complete')return false;
  const destination=['campus','notice'].includes(data.scene)?studentHall(game.personal):'cafe';
  if(place!==destination||view!=='inside'||roomOpen) {
    const door=approaches[destination];
    roomOpen=false;roomThird=false;place=destination;view='inside';angleSnap=true;
    if(door)setWalkPosition(door.x,door.z);
    sceneFor(destination);
    if(destination==='cafe')for(const id of ['taeo','minji'])avatars.get(id).root.visible=false;
  }
  const round=data.scene==='round'?aidRoundAt(data.round):null;
  setPanel({kind:round?'settlement-rebuttal':'aid-story',chapter:2,mandatory:true,round,cards:aidDeck,...options});
  hud();
  return true;
}

function aidAction(action,value,options={}) {
  const next=advanceAidChapter(game,action,value);
  if(next===game)return;
  game=next;
  if(next.chapterTwo.phase==='complete') {
    stopSafeTrip();guide='';setPanel(null);leave(true);save({quietFeedback:true});hud();updateGuide();
    if(value==='wall'||value==='later')startWall();
    else feedback.announce('2장 학비·생활비를 마쳤어요.','story');
    return;
  }
  const hit=action==='rebuttal-submit'&&next.chapterTwo.rebuttal.mode==='result';
  showAidScene({...options,effect:hit?next.chapterTwo.rebuttal.verdict:undefined});
  save({quietFeedback:true});
}

function showWall() {
  stopSafeTrip();guide='';
  setPanel({kind:'wall-story',chapter:3,mandatory:true});
  hud();
}

function startWall() {
  if(!wallReady(game))return;
  if(!isWallChapter(game))game=startWallChapter(game);
  if(!isWallChapter(game))return;
  save({quietFeedback:true});showWall();
}

async function shareWallReceipt() {
  const current=panel;
  const result=wallStory.endings[wallEnding(game)];
  if(!result)return;
  const text=`틈 · ${result.title}\n${result.line}`,url=cleanHandoffUrl(location.href);
  if(navigator.share&&url) {
    try {await navigator.share({title:'틈 · 한 학기 영수증',text,url});return;}
    catch(error) {if(error.name==='AbortError')return;}
  }
  let copied=false;
  try {await navigator.clipboard.writeText([text,url].filter(Boolean).join('\n'));copied=true;} catch { /* Clipboard can be restricted in embedded browsers. */ }
  const status=current===panel&&sheet.querySelector('.wall-share-status');
  if(status){status.hidden=false;status.textContent=copied?'영수증과 링크를 복사했어요.':'공유할 수 없어요. 브라우저에서 다시 시도해 주세요.';}
}

function wallAction(action,value) {
  if(action==='share'){void shareWallReceipt();return;}
  const next=advanceWallChapter(game,action,value);
  if(action==='appeal'&&next.chapterThree.appeal) {
    game=next;save({quietFeedback:true});
    setPanel({kind:'phone',tab:'future',section:'calendar',back:panel});
    return;
  }
  if(next===game)return;
  game=next;save({quietFeedback:true});
  if(isWallChapter(game))showWall();
  else startSecondChapter();
}

function startSecondChapter() {
  if(settlementActive(game)||!game.story.chapter2)return false;
  if(!legacyHousingRent&&useHousingRent&&!game.chapterTwo&&!game.chapterThree) {
    if(!game.housingChapterTwo){
      game={...game,housingChapterTwo:chapterTwoDemoStart(game)};
      save({quietFeedback:true});
    }
    showHousingChapterTwo();return true;
  }
  if(demoMode)return false;
  if(legacyHousingRent&&useHousingRent&&!game.chapterTwo&&!game.chapterThree) {
    if(game.housingRent?.scene==='done')return false;
    game=startHousingRent(game);
    save({quietFeedback:true});showHousingRent();return true;
  }
  if(!game.chapterTwo&&useAidStory) {
    game=startAidChapter(game);
    feedback.clearNotices();livePhoneBanners.reset();
    stopSafeTrip();guide='';
  }
  if(isAidChapter(game)) {
    const shown=showAidScene();
    if(shown)save({quietFeedback:true});
    return shown;
  }
  if(!isSecondV2(game)&&game.chapterTwo?.phase==='complete')return false;
  if(!isSecondV2(game)) {
    game=startSecondV2(game);
    stopSafeTrip();guide='';save({quietFeedback:true});
  }
  if(game.chapterTwo.phase==='complete')return false;
  showSecondScene();
  return true;
}

function showHousingRent() {
  selectAlleyEpisode('housing');
  const phase=game.housingRent.scene;
  if(useHousingAlley()&&rentAlleyDoor[phase]&&alleyRoom?.id!==rentAlleyDoor[phase]){
    rentWalk(phase);
    return;
  }
  stopSafeTrip();guide='';
  setPanel({kind:'housing-rent-story',mandatory:true});
  hud();
}

function housingRentAction(action,value) {
  const next=advanceHousingRent(game,action,value);
  if(next!==game){game=next;save({quietFeedback:true});}
  else if(action!=='appeal'||!game.housingRent.appeal)return;
  if(action==='appeal')setPanel({kind:'phone',tab:'future',section:'calendar',back:panel});
  else if(game.housingRent.scene==='done'){alleyRoom=null;setPanel({kind:'phone',tab:'future',section:'home'});}
  else showHousingRent();
}

function chapterTwoDemoAction(action,value) {
  const previous=game.housingChapterTwo,updated=advanceChapterTwoDemo(previous,action,value,{demo:demoMode});
  if(previous===updated)return false;
  game={...game,housingChapterTwo:updated};
  save({quietFeedback:true});
  showHousingChapterTwo();
  const next=panel;
  if(updated.filling)
    setTimeout(()=>{if(panel===next)chapterTwoDemoAction('auto-next');},300);
  else if(updated.checked.exception&&!previous.checked.exception)
    setTimeout(()=>{if(panel===next)chapterTwoDemoAction('wall');},1250);
  return true;
}

function showHousingChapterTwo() {
  selectAlleyEpisode('housing');
  if(game.housingChapterTwo.view==='alley') {
    const plan={...episodeAlleyArea(),target:'villa',
      tasks:['해든빌 · '+chapterTwoRoomTask,'단서를 청년월세 조건표와 대조하기'],
      lockReason:id=>id==='villa'?null:id==='cafe'?'이번 장은 해든빌 내 방에서 조사해요.':'이번 장에서 들를 일이 없어요.',
      continue:()=>chapterTwoDemoAction('enter-room')};
    showAlley({...plan,enter:site=>useAlleyDoor(site,plan)});
    return;
  }
  setPanel({kind:'housing-ch2-demo',mandatory:true});
  hud();
}
const settlementFlow=createSettlementFlow({
  get:()=>game,panel:()=>panel,show:setPanel,near:settlementNear,
  prelude:useAidStory&&wallStory.enabled,
  housingStory:()=>isHousingStory(game),
  chapterV2:housingPhones,
  needsPhoneLesson:()=>housingLessonStep<3,
  phoneLesson(){
    setPanel({kind:'housing-phone-lesson',step:housingLessonStep,opened:housingLessonStep>0,
      mode:housingLessonStep===2?'future':'present',mandatory:true});
    hud();
  },
  learn(event){if(housingPhones())rememberHousingLesson(nextHousingLesson(housingLessonStep,event));},
  alley:useHousingAlley,
  coachActive:()=>gameplayHelp.scene.visible(),
  officeArtwork:availableOfficeArtwork,
  set(next,store=true){game=next;if(store)save({quietFeedback:true});},
  scene:manageSettlementScene,
  roadAtArrival:openRoadTip,
  tipOpen:()=>['settlement-tip','settlement-tip-answer'].includes(panel?.kind),
  hideCutIn:settlementCutInDismiss,
  rebuttalImpact:settlementImpact,
  walk(){
    const phase=settlementOf(game).phase,fromContract=phase==='walk-office'&&place==='home';
    if(useHousingAlley()&&housingWalk(phase))return;
    if(phase==='walk-contract')void availableOfficeArtwork();
    if(view==='inside'&&!(phase==='walk-mentor'&&place===housingPlace(game.personal)&&housingKind(game.personal)==='dorm')) {
      leave(true);
      if(fromContract){setWalkPosition(contractEntry.x,contractEntry.z);save({quietFeedback:true});}
    }
    if(view==='inside'&&!roomOpen)enterPersonalRoom();
    guide='settlement';priorNear='';setPanel(null);hud();updateGuide();
  },
  mentorExit(){mentorLeavingAt=performance.now();},
  paint(text){
    if(settlementClock.lastElementChild.textContent===text)return;
    settlementClock.lastElementChild.textContent=text;
    for(const node of sheet.querySelectorAll('[data-settlement-clock]'))if(node.textContent!==text)node.textContent=text;
  },
  finish(startTwo){
    if(view==='inside')leave(true);
    placeLandlord();guide='';setPanel(null);stampMorning();
    if(!startTwo)game=enterFreeTime(game);
    save();hud();updateGuide();
    friendTest?.finishChapterOne();friendTest?.finish();
    if(!episodeAlleyArea())feedback.announce(townUnlockedMessage,'story',{hold:5200,importance:3});
  },
  hint:line=>feedback.announce(line,'story',{hold:2800}),
  free:openDiaryQuest,
  startTwo(){
    if(game.chapterTwo){startSecondChapter();return;}
    game={...game,story:{...game.story,chapter2:true}};
    save();startSecondChapter();
  },
});
new ResizeObserver(resize).observe(surface);hud();updateGuide();
if(portraitAudit)window.portraitAudit={
  stage(raw,location,npc) {
    setPanel(null);
    game=readSave(raw);
    feedback.update(null);feedback.update(game,{quiet:true});
    roomOpen=false;
    place=location;
    view=place==='street'?'overhead':'inside';
    const spot=npc?destinationFor(npc):byPlace[location];
    if(spot)position.set(spot.doorX??spot.x,0,spot.doorZ??spot.z);
    if(view==='inside')sceneFor(place);
    placeLandlord();angleSnap=true;hud();
  },
  dialoguePosition:()=>panel?.kind==='dialogue'?{index:panel.index,total:panel.lines.length,speaker:panel.lines[panel.index][0]}:null,
  offer:id=>offer(quests[id]),
  interact:interactWith,
  diary:playDiaryScene,
  depth:depthQuestAction,
  campus:campusAction,
  opening:showOpening,
  two:(...args)=>chapterFlow.interact(...args),
  resume:()=>chapterFlow.resume(),
  street:()=>chapterFlow.openStreet(),
  panel:setPanel,
  impactAt(time,severity='minor'){
    if(!impact)startTrafficAccident({reviewSeverity:severity});
    if(impact){impact.reviewTime=time;freezeUntil=0;}
  },
  impactLive(){if(impact){delete impact.reviewTime;impact.at=performance.now();}},
  holdRoomExit(progress){roomReviewProgress=progress;},
  room:enterPersonalRoom,
  sceneCast(name) {
    if(settlementInContract())return contractRoom?.children.find(node=>node.userData.settlementRole===name)?.name??null;
    return (name==='mentor'?mentor:avatars.get(name))?.root.name??null;
  },
  clerkBadge:()=>!!avatars.get('clerk')?.root.getObjectByName('StaffLanyard'),
  roomFrame() {
    const rim=[];
    for(const x of [-2.24,2.24])for(const z of [-2.04,2.32]) {
      const point=new T.Vector3(x,0,z).project(camera);
      rim.push([point.x,point.y]);
    }
    return {wide:roomThird,mode:roomPlayer?.root.userData.modelMode,rim,roommate:!!roommate};
  },
  orbitFrame() {
    const {x,y,z}=camera.position;
    return {eye:[x,y,z],safe:view==='inside'?y>.05:!cameraBlocked(x,y,z),
      mode:orbitMode(),requestedPitch:roomOpen?roomTilt:orbitTilt(view),
      yawVelocity:orbitVelocity,tiltVelocity,heading:player.root.rotation.y};
  },
  villaCamera({turn,zoom:scale,pitch}) {
    yaw=turn;zoom=zoomShown=scale;
    townTilt=pitch===undefined?null:T.MathUtils.degToRad(pitch);
    angleSnap=true;
  },
  villaFrame() {
    const canvas=renderer.domElement,rect=canvas.getBoundingClientRect();
    const gl=renderer.getContext(),gpu=gl.getExtension('WEBGL_debug_renderer_info');
    return {detail:street.userData.haedeunVisible(),approach:haedeunApproach,settled:resolutionSettled,
      position:position.toArray(),eye:camera.position.toArray(),fov:camera.fov,yaw,
      ratio:renderer.getPixelRatio(),css:[rect.width,rect.height],buffer:[canvas.width,canvas.height],
      dpr:devicePixelRatio,antialias:gl.getContextAttributes().antialias,gpu:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):null,
      ...renderer.info.render,textures:renderer.info.memory.textures};
  },
  faceDepth:()=>import('./face-depth-review.mjs').then(module=>module.reviewFaceDepth()),
  enter,
  leave,
  save,
  finishQuest,
  key:revealKey,
  audio:()=>audio.inspect(),
  audioProbes:audio,
  patrolScene(raw,{car,target,kind='car',zoom=1.2,heading=4.56}) {
    setPanel(null);stopSafeTrip();
    game=readSave(raw);view='overhead';place='';roomOpen=false;
    initializePatrols();patrolReview=true;
    for(const unit of patrols) {
      const chosen=unit.spec.kind===kind&&(unit.spec.id==='campus-car'||kind==='foot');
      const at=chosen?car:{x:target.x+90,z:target.z+90,dx:0,dz:1};
      unit.pose={...at,id:unit.spec.id,kind:unit.spec.kind,y:groundHeight(at.x,at.z),grade:0,moving:true};
    }
    position.set(target.x,groundHeight(target.x,target.z),target.z);
    yaw=heading;zoomShown=zoom;setZoom(zoom);
    feedback.update(null);feedback.update(game,{quiet:true});
    angleSnap=true;placeLandlord();hud();updateGuide();
  },
  patrolStop() {
    game={...game,mobility:{...game.mobility,ride:{...game.mobility.ride,helmet:false}}};
    checkPatrol('road');
  },
  patrolLights:()=>[...policeModels??[]].filter(([,model])=>model.root.userData.beacon).map(([id])=>id),
  patrolFrame() {
    const car=policeModels.get('campus-car').root;
    const screen=car.localToWorld(new T.Vector3(0,.78,0)).project(camera);
    return {x:(screen.x+1)/2,y:(1-screen.y)/2,visible:car.visible};
  },
  guidancePosition({x,z},destination='') {
    setPanel(null);stopSafeTrip();
    roomOpen=false;place='';view='overhead';guide=destination;
    position.set(x,groundHeight(x,z),z);routeCache=null;
    priorNear='';angleSnap=true;hud();
  },
  guidanceTrip:()=>safeTrip&&{start:safeTrip.start,path:safeTrip.path,target:safeTrip.target},
  guideRate(value) {auditWalkMultiplier=Math.min(3,Math.max(1,value));},
  guidanceStatus:()=>({position:[position.x,position.z],guide,blocks:moveBlock,panel:panel?.kind,cache:routeCache&&{
    from:[routeCache.fromX,routeCache.fromZ],target:[routeCache.x,routeCache.z],plan:routeCache.plan?.path.length,loading:routeCache.loading,error:routeCache.error}}),
  streetHud() {
    const actor=avatars.get('landlord').root;
    const screen=new T.Vector3().copy(position).project(camera);
    return {position:{x:position.x,z:position.z},landlord:{x:actor.position.x,z:actor.position.z},gap:where(actor.position,position.x,position.z),
      playerYaw:player.root.rotation.y,landlordYaw:actor.rotation.y,avatarBottom:(1-screen.y)*height/2,shift:thoughtShift,
      contacts:streetPeople.map(({x,z})=>({x,z}))};
  },
  layout(raw,definition){
    const state=raw?readSave(raw):game;
    const selected=definition.kind==='map'?{position,guide:'',canGuide:true,layers:shownTransit,path:[]}:{};
    sheet.dataset.kind=definition.kind;
    sheet.innerHTML=`<section class="panel ${definition.kind}" role="dialog">${overlayContent(state,definition,selected)}</section>`;
  },
};
if(renderer){
  resize();
  function firstFrame(time) {
    if(initialWorldReady&&modelReady)tick(time);
    else requestAnimationFrame(firstFrame);
  }
  requestAnimationFrame(firstFrame);
} else requestAnimationFrame(tick);
if(demoMode)introTrailer.open();
else if(!game) {
  setPanel(saveUpgradePending?{kind:'save-upgrade',mandatory:true}:
    needsSaveRecovery?{kind:'save-recovery',mandatory:true}:{kind:'identity'});
  if(!saveUpgradePending&&!needsSaveRecovery)introTrailer.open();
}
else if(renderer||episodeAlleyArea()) {
  if(!settlementOf(game)&&chapterOneLocked(game)&&!portraitAudit) {
    game=startSettlement(activateDiary(game));
    setSettlementStart();placeLandlord();save();
  }
  if(!depthOf(game).morning){stampMorning();save();}
  if(view!=='inside')showMapIntro();
  if(episodeAlleyArea()?.episode==='health')openHealthEpisode({kind:'phone',tab:'future',section:healthEpisodeSection});
  else if(settlementActive(game))settlementFlow.resume();
  else if(depthOf(game).townWelcomePending&&diaryFragment(game,1))setPanel({kind:'diary-end',recovered:true});
  else if(isWallChapter(game))showWall();
  else if(game.chapterThree){
    if(!isThirdV2(game))startThirdChapter();else {
      if(testThird)save({quietFeedback:true});
      seoulFlow.resume();
    }
  }
  else if(depthOf(game).deathPending)setPanel({kind:'depth-death'});
  else if(game.mobility.hospital)setPanel({kind:'hospital'});
  else if(game.mobility.incident)setPanel({kind:'incident'});
  else if(game.mobility.notice)setPanel({kind:'patrol'});
  else if(rideType()==='bus')showBusWindow();
  else if(isAidChapter(game))startSecondChapter();
  else if(resumeHousingIntro()) { /* Continue the saved housing introduction. */ }
  else if(checkoutDue(game))showDormCheckout();
  else if(view==='inside'&&place===housingPlace(game.personal)&&!game.story.openingSeen)showOpening();
  else if(view==='inside'&&place===housingPlace(game.personal)&&['desk','phone','door'].includes(currentLesson(game)?.id))enterPersonalRoom();
  else if(view==='inside'&&place===housingPlace(game.personal)&&!game.story.charged)setPanel({kind:'charger'});
  else if(game.story.chapter2&&startSecondChapter()) { /* Opening and committed chapter screens resume here. */ }
  else if(!diaryEnabled(game)&&!cleared(game)&&!rideType()&&currentQuest(game)?.giver==='sys'&&game.status[currentQuest(game).id]==='found')offer(currentQuest(game));
  else if(episodeAlleyArea())setPanel(null);
}
