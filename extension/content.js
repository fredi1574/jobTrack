window.__jobTrackAutoFill = function (profile) {
  if (!profile) return 0;

  const setNativeValue = (el, value) => {
    const prototype = Object.getPrototypeOf(el);
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const getFieldHint = (el) => {
    const parts = [
      el.name,
      el.id,
      el.autocomplete,
      el.placeholder,
      el.getAttribute("aria-label"),
    ];
    if (el.id) {
      const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (label) parts.push(label.textContent);
    }
    const parentLabel = el.closest("label");
    if (parentLabel) parts.push(parentLabel.textContent);
    return parts.filter(Boolean).join(" ").toLowerCase();
  };

  const rules = [
    { match: /first.?name|given.?name/, value: profile.firstName },
    { match: /last.?name|family.?name|surname/, value: profile.lastName },
    { match: /full.?name|^name\b/, value: profile.fullName },
    { match: /e-?mail/, value: profile.email },
    { match: /phone|mobile|tel/, value: profile.phone },
    { match: /linkedin/, value: profile.linkedin },
    { match: /github/, value: profile.github },
    { match: /portfolio|website|personal.?url/, value: profile.portfolio },
    { match: /location|city/, value: profile.location },
  ];

  let filledCount = 0;
  const inputs = document.querySelectorAll(
    'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"])',
  );

  for (const el of inputs) {
    if (el.disabled || el.readOnly || el.value.trim().length > 0) continue;
    const hint = getFieldHint(el);
    if (!hint) continue;

    for (const rule of rules) {
      if (rule.value && rule.match.test(hint)) {
        setNativeValue(el, rule.value);
        filledCount += 1;
        break;
      }
    }
  }

  return filledCount;
};
