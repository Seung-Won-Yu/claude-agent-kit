(function () {
  var data = window.KIT_DATA;
  if (!data) return;

  var EFFECT = {
    "read-only": "읽기만",
    "workspace-write": "작업 폴더 안에서 수정",
    "external-write": "외부 서비스에 쓰기",
    "destructive": "되돌릴 수 없는 변경"
  };

  function text(id, value, quiet) {
    var node = document.getElementById(id);
    node.textContent = value;
    node.classList.toggle("is-quiet", Boolean(quiet));
  }

  // 요청 고르기
  var route = document.getElementById("route");
  var holder = document.getElementById("requests");
  var buttons = [];

  function show(index) {
    var item = data.routing[index];
    var answer = item.answer;
    var noSkill = !answer.primary_skill || answer.primary_skill === "none";
    var noAgent = !answer.agent || answer.agent === "none";
    text("v-request", item.prompt);
    text("v-effect", EFFECT[answer.effect] || answer.effect || "판단 없음");
    text("v-skill", noSkill ? "스킬 없이 직접 처리" : answer.primary_skill, noSkill);
    text("v-agent", noAgent ? "메인 대화가 직접" : answer.agent, noAgent);
    text("v-confirm", answer.confirm_first ? "먼저 묻습니다" : "바로 진행", !answer.confirm_first);
    route.dataset.agent = noAgent ? "" : answer.agent;
    buttons.forEach(function (button, i) {
      button.setAttribute("aria-pressed", String(i === index));
    });
  }

  data.featured.forEach(function (index, position) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = data.routing[index].prompt;
    button.addEventListener("click", function () { show(index); });
    buttons[index] = button;
    holder.appendChild(button);
    if (position === 0) show(index);
  });

  // 스킬 묶음
  var groups = document.getElementById("groups");
  data.groups.forEach(function (group) {
    var section = document.createElement("div");
    section.className = "group";
    var title = document.createElement("h3");
    title.textContent = group.title;
    var list = document.createElement("ul");
    group.skills.forEach(function (skill) {
      var row = document.createElement("li");
      var name = document.createElement("code");
      name.textContent = skill.name;
      var role = document.createElement("span");
      role.textContent = skill.role;
      row.appendChild(name);
      row.appendChild(role);
      list.appendChild(row);
    });
    section.appendChild(title);
    section.appendChild(list);
    groups.appendChild(section);
  });

  // 실측
  function rows(id, items) {
    var body = document.getElementById(id);
    items.forEach(function (item) {
      var row = document.createElement("tr");
      var label = document.createElement("td");
      label.textContent = item[0];
      var value = document.createElement("td");
      value.className = "num";
      value.textContent = item[1];
      row.appendChild(label);
      row.appendChild(value);
      body.appendChild(row);
    });
  }

  document.getElementById("measured-lede").textContent = data.measuredLede;
  document.getElementById("case-count").textContent = data.summary.cases;
  document.getElementById("miss-note").textContent = data.missNote;
  rows("fixed-rows", data.fixed);
  rows("score-rows", data.scores);

  // 설치 명령 복사
  var copy = document.getElementById("copy");
  copy.addEventListener("click", function () {
    var label = copy.textContent;
    navigator.clipboard.writeText(document.getElementById("install-code").textContent).then(function () {
      copy.textContent = copy.dataset.done;
      setTimeout(function () { copy.textContent = label; }, 1800);
    });
  });
})();
