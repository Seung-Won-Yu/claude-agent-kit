// Browser version of hooks/guard-dangerous-bash.py. The rule tables come from the
// hook itself (assets/data.js); this file ports the matching steps. Heredoc bodies
// are not stripped here because the page only takes a single line.
(function () {
  function fullMatch(pattern, value) {
    return new RegExp("^(?:" + pattern + ")$").test(value);
  }

  function unquote(token) {
    return token.replace(/^['"]+|['"]+$/g, "");
  }

  function norm(value) {
    return value.replace(/\s+/g, " ").replace(/\bgit (-C \S+ |--no-pager )+/g, "git ").trim();
  }

  function stripCommitMessages(value) {
    return value.replace(
      /(\bgit\s+(?:commit|tag)\b[^;&|\n]*?\s(?:-m|--message)(?:=|\s+))("(?:[^"\\]|\\.)*"|'[^']*')/gs,
      function (all, head, message) {
        return message[0] === '"' && /\$\(|`/.test(message) ? all : head + "MSG";
      });
  }

  function rmTargetsAllTmp(segment, roots) {
    var tokens = segment.split(" ");
    var at = tokens.indexOf("rm");
    if (at < 0) return false;
    var args = tokens.slice(at + 1).filter(function (t) {
      return t && t[0] !== "-" && !fullMatch("\\d?>>?\\S*|&>\\S*", t);
    }).map(unquote);
    if (!args.length) return false;
    return args.every(function (arg) {
      var root = roots.find(function (r) { return arg.startsWith(r); });
      if (!root || arg.includes("..") || /[*?[$`~{]/.test(arg)) return false;
      return arg.slice(root.length).replace(/^\/+|\/+$/g, "") !== "";
    });
  }

  function writeTargets(segment) {
    var tokens = segment.split(" ");
    var out = [];
    tokens.forEach(function (t, i) {
      if (fullMatch("\\d?>>?|&>>?", t) && i + 1 < tokens.length) out.push(tokens[i + 1]);
      else if (fullMatch("\\d?>>?[^&\\s].*", t)) out.push(t.replace(/^\d?>>?/, ""));
    });
    var head = tokens.find(function (t) { return t && !fullMatch("\\w+=\\S*", t); }) || "";
    var args = tokens.slice(1).filter(function (t) { return t && t[0] !== "-"; });
    if (head === "tee") out = out.concat(args);
    else if (["cp", "mv", "install"].includes(head) && args.length) out.push(args[args.length - 1]);
    else if (head === "sed" && args.length && tokens.some(function (t) { return t.startsWith("-i"); })) out.push(args[args.length - 1]);
    return out.map(unquote);
  }

  // Returns the hook's reason when the command is blocked, or null when it passes.
  globalThis.KIT_GUARD = function (command, guard) {
    if (!command.trim()) return null;
    var text = stripCommitMessages(command.replace(/\\\n/g, " "));
    var whole = norm(text);
    var segments = text.split(/&&|\|\||;|\||\n/).map(norm).filter(Boolean);
    var i, j;

    for (i = 0; i < guard.wholeRules.length; i++) {
      if (new RegExp(guard.wholeRules[i][0]).test(whole)) return guard.wholeRules[i][1];
    }
    for (i = 0; i < segments.length; i++) {
      for (j = 0; j < guard.rules.length; j++) {
        if (!new RegExp(guard.rules[j][0]).test(segments[i])) continue;
        if (guard.rules[j][0] === guard.rmRecursive && rmTargetsAllTmp(segments[i], guard.tmpRoots)) continue;
        return guard.rules[j][1];
      }
    }
    var sensitive = new RegExp(guard.sensitive);
    var template = new RegExp(guard.template);
    for (i = 0; i < segments.length; i++) {
      var targets = writeTargets(segments[i]);
      for (j = 0; j < targets.length; j++) {
        if (!template.test(targets[j]) && sensitive.test(targets[j])) {
          return "민감 파일 쓰기 차단(" + targets[j] + "): 비밀·설정 파일은 사용자 확인 필요";
        }
      }
    }
    return null;
  };
})();
