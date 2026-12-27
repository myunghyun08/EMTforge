import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../engine/engine.dart';

/// 공유 서버. 표를 직접 만지지 않고 docs/account/missions.sql 의 함수만 부른다.
/// 아래 두 값은 공개되어도 되는 주소와 공개 키다. 비밀 키는 앱에 넣지 않는다.
class Cloud {
  Cloud._(this._db);

  static const _url = String.fromEnvironment('SUPA_URL', defaultValue: 'https://azjqpsuhstcdxxjesvke.supabase.co');
  static const _key = String.fromEnvironment('SUPA_KEY', defaultValue: 'sb_publishable_viaUCRUdjq0v6D3a177mJQ_uJZ0NOv2');

  /// 링크의 앞부분. 공개할 주소가 정해지면 빌드할 때 넣는다.
  static const _base = String.fromEnvironment('SHARE_BASE');
  static const help = 'hyun23348@gmail.com';

  final SupabaseClient? _db;

  static Future<Cloud> open() async {
    try {
      final s = await Supabase.initialize(url: _url, publishableKey: _key, debug: false);
      return Cloud._(s.client);
    } catch (_) {
      return Cloud._(null);
    }
  }

  bool get signedIn => _db?.auth.currentUser != null;
  Stream<Object?> get changes => _db?.auth.onAuthStateChange ?? const Stream.empty();

  Future<void> signIn() async {
    final here = kIsWeb ? Uri.base.replace(query: '', fragment: '').toString().replaceAll(RegExp(r'[?#]+$'), '') : null;
    await _db?.auth.signInWithOAuth(OAuthProvider.google, redirectTo: here);
  }

  Future<void> signOut() async => _db?.auth.signOut();

  static String link(String code) {
    final b = _base.isNotEmpty ? _base : (kIsWeb ? Uri.base.replace(query: '', fragment: '').toString().replaceAll(RegExp(r'[?#]+$'), '') : '');
    return b.isEmpty ? '' : '$b?m=$code';
  }

  Future<Object?> _call(String fn, [Map<String, dynamic>? p]) async {
    final db = _db;
    if (db == null) throw const CloudError('인터넷에 연결되지 않았습니다. 연결한 뒤 다시 해 주세요.');
    try {
      return await db.rpc<Object?>('mission_$fn', params: p).timeout(const Duration(seconds: 12));
    } on PostgrestException catch (e) {
      throw CloudError(_say(e), soon: e.code == 'PGRST202');
    } catch (_) {
      throw const CloudError('서버에 연결하지 못했습니다. 잠시 뒤 다시 해 주세요.');
    }
  }

  static String _say(PostgrestException e) {
    final m = e.message;
    if (e.code == 'PGRST202') return '공유 서버를 준비하고 있습니다. 만든 임무는 이 기기에서 계속 고치고 해 볼 수 있습니다.';
    if (m.contains('bad text word')) return '욕설이나 성적인 표현이 들어 있어 올릴 수 없습니다.';
    if (m.contains('bad text person')) return '전화번호 같은 개인정보가 들어 있어 올릴 수 없습니다.';
    if (m.contains('bad text link')) return '인터넷 주소가 들어 있어 올릴 수 없습니다.';
    if (m.contains('bad nick')) return '쓸 수 없는 이름입니다. 1~12글자로 다르게 적어 주세요.';
    if (m.contains('too many')) return '한 사람이 올릴 수 있는 임무는 50개까지입니다.';
    if (m.contains('too fast')) return '오늘은 더 할 수 없습니다. 내일 다시 해 주세요.';
    if (m.contains('blocked')) return '이용이 제한된 계정입니다. 문의: $help';
    if (m.contains('not signed in')) return '먼저 구글로 로그인해 주세요.';
    if (m == 'none') return '찾을 수 없는 임무입니다. 지워졌거나 가려졌을 수 있습니다.';
    return '서버에서 받지 못했습니다. 내용을 확인하고 다시 해 주세요.';
  }

  Future<List<Json>> _rows(String fn, [Map<String, dynamic>? p]) async => ((await _call(fn, p) as List?) ?? const []).cast<Json>();
  Future<List<Json>> browse({String sort = 'hot', String? cat, String? find, int from = 0}) => _rows('list', {'p_sort': sort, 'p_cat': cat, 'p_find': find, 'p_from': from});
  Future<List<Json>> mine() => _rows('mine');
  Future<Json?> get(String code) async => await _call('get', {'p_code': code}) as Json?;
  Future<Json> publish(Json doc, String nick, bool shown, String? code) async => await _call('publish', {'p_doc': doc, 'p_nick': nick, 'p_shown': shown, 'p_code': code}) as Json;
  Future<Json> done(String code, int score) async => await _call('done', {'p_code': code, 'p_score': score}) as Json;
  Future<Json> like(String code, bool on) async => await _call('like', {'p_code': code, 'p_on': on}) as Json;
  Future<void> report(String code, String why, String note) => _call('report', {'p_code': code, 'p_why': why, 'p_note': note});
  Future<void> mute(String code) => _call('mute', {'p_code': code});
  Future<void> unmuteAll() => _call('unmute_all');
  Future<void> remove(String code) => _call('remove', {'p_code': code});
}

class CloudError implements Exception {
  const CloudError(this.say, {this.soon = false});
  final String say;

  /// 서버 함수가 아직 없는 상태
  final bool soon;
}
