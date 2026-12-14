// Only for the lifetime of the signed-in iOS shell. Never persist or log this.
export type BoardResume = { path: string; teacher?: { id: string; token: string } };

export function boardPath(url: string, origin: string): string | null {
  if (!url.startsWith(origin + '/')) return null;
  const path = url.slice(origin.length).split(/[?#]/, 1)[0];
  return /^\/(?:board-lab|(?:online-classes|lesson-board)\/[a-zA-Z0-9_~-][a-zA-Z0-9_.~-]{0,255})$/.test(path)
    ? path : null;
}

// WKWebView reports React Router navigation through its history shim.
// Read only the existing temporary teacher credential, never mint a new one.
export function captureTeacher(origin: string, generation: number): string {
  return `(function(){
    if (window.top !== window || location.origin !== ${JSON.stringify(origin)}) return;
    try {
      var read = function(key){ return sessionStorage.getItem('mindcrafti.impersonation.' + key); };
      if (read('role') !== 'TEACHER' || !read('accessToken')) return;
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type:'mindcrafti:board-teacher', generation:${generation}, path:location.pathname,
        id:read('userId'), token:read('accessToken')
      }));
    } catch(e) {}
  })(); true;`;
}

export function readTeacher(url: string, data: string, origin: string, generation: number, path: string) {
  if (!url.startsWith(origin + '/') || data.length > 9000 || boardPath(origin + path, origin) !== path) return null;
  try {
    const value = JSON.parse(data);
    if (value?.type !== 'mindcrafti:board-teacher' || value.generation !== generation || value.path !== path
        || typeof value.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(value.id)
        || typeof value.token !== 'string' || !/^[A-Za-z0-9_.-]{1,8192}$/.test(value.token)) return null;
    return { id: value.id as string, token: value.token as string };
  } catch { return null; }
}

// Runs inside the trusted bootstrap before the web client reads sessionStorage.
// The web app still validates the token with /auth/me and checks class access.
export function resumeBoard(board: BoardResume): string {
  return `(function(){
    if (window.top !== window || location.pathname !== ${JSON.stringify(board.path)}
        || location.search !== '?mobileBoardResume=1') return;
    var teacher = ${JSON.stringify(board.teacher ?? null)};
    if (teacher) {
      var put = function(key, value){ sessionStorage.setItem('mindcrafti.impersonation.' + key, value); };
      put('adminToken', localStorage.getItem('accessToken'));
      put('userId', teacher.id);
      put('role', 'TEACHER');
      put('returnTo', '/admin/lessons?teacherId=' + teacher.id);
      put('accessToken', teacher.token);
    }
    // Leave a real back target for the room's navigate(-1) after a remount.
    var path = location.pathname;
    history.replaceState({idx:0}, '', teacher ? '/teacher/lessons' : '/');
    history.pushState({idx:1}, '', path);
  })();`;
}
