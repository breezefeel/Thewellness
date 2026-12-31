/* 금지어·주의어 목록 (한곳). planner-sync-rules / planner-import / 자동 점검이 그대로 쓴다. */
var PlannerBannedWords = (function(){
  /** 본문에 쓰면 안 되는 말. 「교정」은 과정명·학회명에서만 예외(아래 isBareGyojung). */
  var FORBIDDEN = Object.freeze([
    '한 번에',
    '끝내기',
    '페이스리프트',
    '펴는',
    '완치',
    '진료',
    '더웰니스',
    '경락'
  ]);
  /** 별칭 — 호출부·문서에서 FORBID 로 참조 */
  var FORBID = FORBIDDEN;
  /**
   * 주의(caution)만. 오류(forbidden)가 아니다.
   * 광고·소식 칸에서만 본다.
   */
  var CAUTION = Object.freeze([
    { word: '치료', channels: ['news', 'ads'] }
  ]);

  function forbiddenList(){
    return FORBIDDEN.slice();
  }
  function cautionList(){
    return CAUTION.map(function(row){
      return { word: row.word, channels: (row.channels || []).slice() };
    });
  }
  /** 「교정」이 과정·학회 밖이면 true */
  function isBareGyojung(line){
    var s = String(line == null ? '' : line);
    return /교정/.test(s) && !/(과정|학회)/.test(s);
  }
  /**
   * 직업·면허·학문 분야 명칭(물리치료사·도수치료사·물리치료 저널 등) 안의 「치료」는
   * 의료행위·효능 표현이 아니므로 검사 전에 지운다. 실제 치료 표현은 남는다.
   */
  function stripTreatmentJobTitles(text){
    var s = String(text == null ? '' : text);
    s = s.replace(/(?:물리|도수|작업|언어|운동|재활|임상|심리|놀이|음악|감각)?치료사/g, '');
    s = s.replace(/물리치료\s*(?:저널|학회|협회|학과|전공|분야|교육|연구|계열|대학원?|자격|면허|시험)/g, '');
    return s;
  }
  /** 의료행위·효능 표현으로서의 「치료」가 남아 있는지 */
  function hasTreatmentClaim(text){
    return stripTreatmentJobTitles(text).indexOf('치료') >= 0;
  }
  function channelAllowsCaution(channel, entry){
    var ch = String(channel || '');
    var list = (entry && entry.channels) || [];
    if(!list.length) return false;
    if(list.indexOf(ch) >= 0) return true;
    if(list.indexOf('news') >= 0 && /^news/i.test(ch)) return true;
    return false;
  }
  /** 텍스트에서 걸린 금지어 목록(교정 포함). import·점검 공통.
   *  channel 이 'cafe' 일 때만 치료·통증을 더 본다. 다른 채널 판정은 그대로다. */
  function findHits(text, channel){
    var t = String(text == null ? '' : text);
    var found = [];
    var seen = {};
    function push(w){
      if(!w || seen[w]) return;
      seen[w] = true;
      found.push(w);
    }
    if(isBareGyojung(t)) push('교정');
    FORBIDDEN.forEach(function(w){
      if(t.indexOf(w) >= 0) push(w);
    });
    if(String(channel || '') === 'cafe'){
      if(hasTreatmentClaim(t)) push('치료');
      if(t.indexOf('통증') >= 0) push('통증');
    }
    return found;
  }

  return {
    FORBIDDEN: FORBIDDEN,
    FORBID: FORBID,
    CAUTION: CAUTION,
    forbiddenList: forbiddenList,
    cautionList: cautionList,
    isBareGyojung: isBareGyojung,
    stripTreatmentJobTitles: stripTreatmentJobTitles,
    hasTreatmentClaim: hasTreatmentClaim,
    channelAllowsCaution: channelAllowsCaution,
    findHits: findHits
  };
})();
if(typeof module !== 'undefined' && module.exports){
  module.exports = PlannerBannedWords;
}
