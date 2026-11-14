export function element(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined || value === null) continue;
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = String(value);
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key === "attributes") {
      for (const [name, attrValue] of Object.entries(value)) node.setAttribute(name, attrValue);
    } else node[key] = value;
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child !== null && child !== undefined) node.append(child);
  }
  return node;
}

export function clear(node) {
  node.replaceChildren();
}

export function valueAt(record, path) {
  return path.split(".").reduce((value, key) => value?.[key], record);
}

export function coerceFieldValue(field, rawValue) {
  if (field.type === "number" || field.lookup) return Number(rawValue);
  return rawValue.trim();
}

export function formValues(form, fields) {
  const values = {};
  for (const field of fields) {
    const input = form.elements.namedItem(field.name);
    if (!input || input.disabled) continue;
    if (field.type === "checkbox") values[field.name] = input.checked;
    else if (input.value !== "") {
      values[field.name] = coerceFieldValue(field, input.value);
    }
  }
  return values;
}
