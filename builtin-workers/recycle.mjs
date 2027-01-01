import { createRequire as __cc_createRequire } from 'node:module';const require = __cc_createRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/.pnpm/cosmokit@1.8.1/node_modules/cosmokit/lib/index.cjs
var require_lib = __commonJS({
  "node_modules/.pnpm/cosmokit@1.8.1/node_modules/cosmokit/lib/index.cjs"(exports, module) {
    "use strict";
    var __defProp2 = Object.defineProperty;
    var __getOwnPropDesc2 = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames2 = Object.getOwnPropertyNames;
    var __hasOwnProp2 = Object.prototype.hasOwnProperty;
    var __export2 = (target, all) => {
      for (var name2 in all)
        __defProp2(target, name2, { get: all[name2], enumerable: true });
    };
    var __copyProps2 = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames2(from))
          if (!__hasOwnProp2.call(to, key) && key !== except)
            __defProp2(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc2(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps2(__defProp2({}, "__esModule", { value: true }), mod);
    var index_exports = {};
    __export2(index_exports, {
      Binary: () => Binary,
      Time: () => Time,
      arrayBufferToBase64: () => arrayBufferToBase64,
      arrayBufferToHex: () => arrayBufferToHex,
      base64ToArrayBuffer: () => base64ToArrayBuffer,
      camelCase: () => camelCase,
      camelize: () => camelize,
      capitalize: () => capitalize,
      clone: () => clone,
      contain: () => contain,
      deduplicate: () => deduplicate,
      deepEqual: () => deepEqual,
      defineProperty: () => defineProperty,
      difference: () => difference,
      filterKeys: () => filterKeys,
      formatProperty: () => formatProperty,
      hexToArrayBuffer: () => hexToArrayBuffer,
      hyphenate: () => hyphenate,
      intersection: () => intersection,
      is: () => is,
      isNonNullable: () => isNonNullable,
      isNullable: () => isNullable,
      isPlainObject: () => isPlainObject,
      makeArray: () => makeArray,
      mapValues: () => mapValues,
      noop: () => noop,
      omit: () => omit,
      paramCase: () => paramCase,
      pick: () => pick,
      remove: () => remove,
      sanitize: () => sanitize,
      snakeCase: () => snakeCase,
      trimSlash: () => trimSlash,
      uncapitalize: () => uncapitalize,
      union: () => union,
      valueMap: () => mapValues
    });
    module.exports = __toCommonJS(index_exports);
    function noop() {
    }
    function isNullable(value) {
      return value === null || value === void 0;
    }
    function isNonNullable(value) {
      return !isNullable(value);
    }
    function isPlainObject(data) {
      return data && typeof data === "object" && !Array.isArray(data);
    }
    function filterKeys(object, filter) {
      return Object.fromEntries(Object.entries(object).filter(([key, value]) => filter(key, value)));
    }
    function mapValues(object, transform) {
      return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, transform(value, key)]));
    }
    function pick(source, keys, forced) {
      if (!keys) return { ...source };
      const result = {};
      for (const key of keys) {
        if (forced || source[key] !== void 0) result[key] = source[key];
      }
      return result;
    }
    function omit(source, keys) {
      if (!keys) return { ...source };
      const result = { ...source };
      for (const key of keys) {
        Reflect.deleteProperty(result, key);
      }
      return result;
    }
    function defineProperty(object, key, value) {
      return Object.defineProperty(object, key, { writable: true, value, enumerable: false });
    }
    function contain(array1, array2) {
      return array2.every((item) => array1.includes(item));
    }
    function intersection(array1, array2) {
      return array1.filter((item) => array2.includes(item));
    }
    function difference(array1, array2) {
      return array1.filter((item) => !array2.includes(item));
    }
    function union(array1, array2) {
      return Array.from(/* @__PURE__ */ new Set([...array1, ...array2]));
    }
    function deduplicate(array) {
      return [...new Set(array)];
    }
    function remove(list, item) {
      const index = list?.indexOf(item);
      if (index >= 0) {
        list.splice(index, 1);
        return true;
      } else {
        return false;
      }
    }
    function makeArray(source) {
      return Array.isArray(source) ? source : isNullable(source) ? [] : [source];
    }
    function is(type, value) {
      if (arguments.length === 1) return (value2) => is(type, value2);
      return type in globalThis && value instanceof globalThis[type] || Object.prototype.toString.call(value).slice(8, -1) === type;
    }
    function isArrayBufferLike(value) {
      return is("ArrayBuffer", value) || is("SharedArrayBuffer", value);
    }
    function isArrayBufferSource(value) {
      return isArrayBufferLike(value) || ArrayBuffer.isView(value);
    }
    var Binary;
    ((Binary2) => {
      Binary2.is = isArrayBufferLike;
      Binary2.isSource = isArrayBufferSource;
      function fromSource(source) {
        if (ArrayBuffer.isView(source)) {
          return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
        } else {
          return source;
        }
      }
      Binary2.fromSource = fromSource;
      function toBase64(source) {
        source = fromSource(source);
        if (typeof Buffer !== "undefined") {
          return Buffer.from(source).toString("base64");
        }
        let binary = "";
        const bytes = new Uint8Array(source);
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
      }
      Binary2.toBase64 = toBase64;
      function fromBase64(source) {
        if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "base64"));
        return Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
      }
      Binary2.fromBase64 = fromBase64;
      function toHex(source) {
        source = fromSource(source);
        if (typeof Buffer !== "undefined") return Buffer.from(source).toString("hex");
        return Array.from(new Uint8Array(source), (byte) => byte.toString(16).padStart(2, "0")).join("");
      }
      Binary2.toHex = toHex;
      function fromHex(source) {
        if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "hex"));
        const hex = source.length % 2 === 0 ? source : source.slice(0, source.length - 1);
        const buffer2 = [];
        for (let i = 0; i < hex.length; i += 2) {
          buffer2.push(parseInt(`${hex[i]}${hex[i + 1]}`, 16));
        }
        return Uint8Array.from(buffer2).buffer;
      }
      Binary2.fromHex = fromHex;
    })(Binary || (Binary = {}));
    var base64ToArrayBuffer = Binary.fromBase64;
    var arrayBufferToBase64 = Binary.toBase64;
    var hexToArrayBuffer = Binary.fromHex;
    var arrayBufferToHex = Binary.toHex;
    function clone(source, refs = /* @__PURE__ */ new Map()) {
      if (!source || typeof source !== "object") return source;
      if (is("Date", source)) return new Date(source.valueOf());
      if (is("RegExp", source)) return new RegExp(source.source, source.flags);
      if (isArrayBufferLike(source)) return source.slice(0);
      if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
      const cached = refs.get(source);
      if (cached) return cached;
      if (Array.isArray(source)) {
        const result2 = [];
        refs.set(source, result2);
        source.forEach((value, index) => {
          result2[index] = Reflect.apply(clone, null, [value, refs]);
        });
        return result2;
      }
      const result = Object.create(Object.getPrototypeOf(source));
      refs.set(source, result);
      for (const key of Reflect.ownKeys(source)) {
        const descriptor = { ...Reflect.getOwnPropertyDescriptor(source, key) };
        if ("value" in descriptor) {
          descriptor.value = Reflect.apply(clone, null, [descriptor.value, refs]);
        }
        Reflect.defineProperty(result, key, descriptor);
      }
      return result;
    }
    function deepEqual(a, b, strict) {
      if (a === b) return true;
      if (!strict && isNullable(a) && isNullable(b)) return true;
      if (typeof a !== typeof b) return false;
      if (typeof a !== "object") return false;
      if (!a || !b) return false;
      function check(test, then) {
        return test(a) ? test(b) ? then(a, b) : false : test(b) ? false : void 0;
      }
      return check(Array.isArray, (a2, b2) => a2.length === b2.length && a2.every((item, index) => deepEqual(item, b2[index]))) ?? check(is("Date"), (a2, b2) => a2.valueOf() === b2.valueOf()) ?? check(is("RegExp"), (a2, b2) => a2.source === b2.source && a2.flags === b2.flags) ?? check(isArrayBufferLike, (a2, b2) => {
        if (a2.byteLength !== b2.byteLength) return false;
        const viewA = new Uint8Array(a2);
        const viewB = new Uint8Array(b2);
        for (let i = 0; i < viewA.length; i++) {
          if (viewA[i] !== viewB[i]) return false;
        }
        return true;
      }) ?? Object.keys({ ...a, ...b }).every((key) => deepEqual(a[key], b[key], strict));
    }
    function capitalize(source) {
      return source.charAt(0).toUpperCase() + source.slice(1);
    }
    function uncapitalize(source) {
      return source.charAt(0).toLowerCase() + source.slice(1);
    }
    function camelCase(source) {
      return source.replace(/[_-][a-z]/g, (str) => str.slice(1).toUpperCase());
    }
    function tokenize(source, delimiters, delimiter) {
      const output = [];
      let state = 0;
      for (let i = 0; i < source.length; i++) {
        const code = source.charCodeAt(i);
        if (code >= 65 && code <= 90) {
          if (state === 1) {
            const next = source.charCodeAt(i + 1);
            if (next >= 97 && next <= 122) {
              output.push(delimiter);
            }
            output.push(code + 32);
          } else {
            if (state !== 0) {
              output.push(delimiter);
            }
            output.push(code + 32);
          }
          state = 1;
        } else if (code >= 97 && code <= 122) {
          output.push(code);
          state = 2;
        } else if (delimiters.includes(code)) {
          if (state !== 0) {
            output.push(delimiter);
          }
          state = 0;
        } else {
          output.push(code);
        }
      }
      return String.fromCharCode(...output);
    }
    function paramCase(source) {
      return tokenize(source, [45, 95], 45);
    }
    function snakeCase(source) {
      return tokenize(source, [45, 95], 95);
    }
    var camelize = camelCase;
    var hyphenate = paramCase;
    function formatProperty(key) {
      if (typeof key !== "string") return `[${key.toString()}]`;
      return /^[a-z_$][\w$]*$/i.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
    }
    function trimSlash(source) {
      return source.replace(/\/$/, "");
    }
    function sanitize(source) {
      if (!source.startsWith("/")) source = "/" + source;
      return trimSlash(source);
    }
    var Time;
    ((Time2) => {
      Time2.millisecond = 1;
      Time2.second = 1e3;
      Time2.minute = Time2.second * 60;
      Time2.hour = Time2.minute * 60;
      Time2.day = Time2.hour * 24;
      Time2.week = Time2.day * 7;
      let timezoneOffset = (/* @__PURE__ */ new Date()).getTimezoneOffset();
      function setTimezoneOffset(offset) {
        timezoneOffset = offset;
      }
      Time2.setTimezoneOffset = setTimezoneOffset;
      function getTimezoneOffset() {
        return timezoneOffset;
      }
      Time2.getTimezoneOffset = getTimezoneOffset;
      function getDateNumber(date = /* @__PURE__ */ new Date(), offset) {
        if (typeof date === "number") date = new Date(date);
        if (offset === void 0) offset = timezoneOffset;
        return Math.floor((date.valueOf() / Time2.minute - offset) / 1440);
      }
      Time2.getDateNumber = getDateNumber;
      function fromDateNumber(value, offset) {
        const date = new Date(value * Time2.day);
        if (offset === void 0) offset = timezoneOffset;
        return new Date(+date + offset * Time2.minute);
      }
      Time2.fromDateNumber = fromDateNumber;
      const numeric = /\d+(?:\.\d+)?/.source;
      const timeRegExp = new RegExp(`^${[
        "w(?:eek(?:s)?)?",
        "d(?:ay(?:s)?)?",
        "h(?:our(?:s)?)?",
        "m(?:in(?:ute)?(?:s)?)?",
        "s(?:ec(?:ond)?(?:s)?)?"
      ].map((unit) => `(${numeric}${unit})?`).join("")}$`);
      function parseTime(source) {
        const capture = timeRegExp.exec(source);
        if (!capture) return 0;
        return (parseFloat(capture[1]) * Time2.week || 0) + (parseFloat(capture[2]) * Time2.day || 0) + (parseFloat(capture[3]) * Time2.hour || 0) + (parseFloat(capture[4]) * Time2.minute || 0) + (parseFloat(capture[5]) * Time2.second || 0);
      }
      Time2.parseTime = parseTime;
      function parseDate(date) {
        const parsed2 = parseTime(date);
        if (parsed2) {
          date = Date.now() + parsed2;
        } else if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(date)) {
          date = `${(/* @__PURE__ */ new Date()).toLocaleDateString()}-${date}`;
        } else if (/^\d{1,2}-\d{1,2}-\d{1,2}(:\d{1,2}){1,2}$/.test(date)) {
          date = `${(/* @__PURE__ */ new Date()).getFullYear()}-${date}`;
        }
        return date ? new Date(date) : /* @__PURE__ */ new Date();
      }
      Time2.parseDate = parseDate;
      function format(ms) {
        const abs = Math.abs(ms);
        if (abs >= Time2.day - Time2.hour / 2) {
          return Math.round(ms / Time2.day) + "d";
        } else if (abs >= Time2.hour - Time2.minute / 2) {
          return Math.round(ms / Time2.hour) + "h";
        } else if (abs >= Time2.minute - Time2.second / 2) {
          return Math.round(ms / Time2.minute) + "m";
        } else if (abs >= Time2.second) {
          return Math.round(ms / Time2.second) + "s";
        }
        return ms + "ms";
      }
      Time2.format = format;
      function toDigits(source, length = 2) {
        return source.toString().padStart(length, "0");
      }
      Time2.toDigits = toDigits;
      function template(template2, time = /* @__PURE__ */ new Date()) {
        return template2.replace("yyyy", time.getFullYear().toString()).replace("yy", time.getFullYear().toString().slice(2)).replace("MM", toDigits(time.getMonth() + 1)).replace("dd", toDigits(time.getDate())).replace("hh", toDigits(time.getHours())).replace("mm", toDigits(time.getMinutes())).replace("ss", toDigits(time.getSeconds())).replace("SSS", toDigits(time.getMilliseconds(), 3));
      }
      Time2.template = template;
    })(Time || (Time = {}));
  }
});

// node_modules/.pnpm/schemastery@3.18.0/node_modules/schemastery/lib/index.cjs
var require_lib2 = __commonJS({
  "node_modules/.pnpm/schemastery@3.18.0/node_modules/schemastery/lib/index.cjs"(exports, module) {
    "use strict";
    var __defProp2 = Object.defineProperty;
    var __name = (target, value) => __defProp2(target, "name", { value, configurable: true });
    var import_cosmokit = require_lib();
    var kSchema = Symbol.for("schemastery");
    var kValidationError = Symbol.for("ValidationError");
    globalThis.__schemastery_index__ ??= 0;
    globalThis.__schemastery_refs__ = void 0;
    var ValidationError = class extends TypeError {
      constructor(message, options) {
        let prefix = "$";
        for (const segment of options.path || []) {
          if (typeof segment === "string") {
            prefix += "." + segment;
          } else if (typeof segment === "number") {
            prefix += "[" + segment + "]";
          } else if (typeof segment === "symbol") {
            prefix += `[Symbol(${segment.toString()})]`;
          }
        }
        if (prefix.startsWith(".")) prefix = prefix.slice(1);
        super((prefix === "$" ? "" : `${prefix} `) + message);
        this.options = options;
      }
      static {
        __name(this, "ValidationError");
      }
      name = "ValidationError";
      static is(error) {
        return !!error?.[kValidationError];
      }
    };
    Object.defineProperty(ValidationError.prototype, kValidationError, {
      value: true
    });
    var Schema2 = /* @__PURE__ */ __name(function(options) {
      const schema = /* @__PURE__ */ __name(function(data, options2 = {}) {
        return Schema2.resolve(data, schema, options2)[0];
      }, "schema");
      if (options.refs) {
        const refs = (0, import_cosmokit.valueMap)(options.refs, (options2) => new Schema2(options2));
        const getRef = /* @__PURE__ */ __name((uid) => refs[uid], "getRef");
        for (const key in refs) {
          const options2 = refs[key];
          options2.sKey = getRef(options2.sKey);
          options2.inner = getRef(options2.inner);
          options2.list = options2.list && options2.list.map(getRef);
          options2.dict = options2.dict && (0, import_cosmokit.valueMap)(options2.dict, getRef);
        }
        return refs[options.uid];
      }
      Object.assign(schema, options);
      if (typeof schema.callback === "string") {
        try {
          schema.callback = new Function("return " + schema.callback)();
        } catch {
        }
      }
      Object.defineProperty(schema, "uid", { value: globalThis.__schemastery_index__++ });
      Object.setPrototypeOf(schema, Schema2.prototype);
      schema.meta ||= {};
      schema.toString = schema.toString.bind(schema);
      return schema;
    }, "Schema");
    Schema2.prototype = Object.create(Function.prototype);
    Schema2.prototype[kSchema] = true;
    Object.defineProperty(Schema2.prototype, "~standard", {
      get() {
        return {
          version: 1,
          vendor: "schemastery",
          validate: /* @__PURE__ */ __name((value) => {
            try {
              return { value: Schema2.resolve(value, this, {})[0] };
            } catch (error) {
              if (ValidationError.is(error)) {
                return { issues: [{ message: error.message, path: error.options.path }] };
              }
              throw error;
            }
          }, "validate")
        };
      }
    });
    Schema2.ValidationError = ValidationError;
    Schema2.prototype.toJSON = /* @__PURE__ */ __name(function toJSON() {
      if (globalThis.__schemastery_refs__) {
        globalThis.__schemastery_refs__[this.uid] ??= JSON.parse(JSON.stringify({ ...this }));
        return this.uid;
      }
      globalThis.__schemastery_refs__ = { [this.uid]: { ...this } };
      globalThis.__schemastery_refs__[this.uid] = JSON.parse(JSON.stringify({ ...this }));
      const result = { uid: this.uid, refs: globalThis.__schemastery_refs__ };
      globalThis.__schemastery_refs__ = void 0;
      return result;
    }, "toJSON");
    Schema2.prototype.set = /* @__PURE__ */ __name(function set(key, value) {
      this.dict[key] = value;
      return this;
    }, "set");
    Schema2.prototype.push = /* @__PURE__ */ __name(function push(value) {
      this.list.push(value);
      return this;
    }, "push");
    function mergeDesc(original, messages) {
      const result = typeof original === "string" ? { "": original } : { ...original };
      for (const locale in messages) {
        const value = messages[locale];
        if (value?.$description || value?.$desc) {
          result[locale] = value.$description || value.$desc;
        } else if (typeof value === "string") {
          result[locale] = value;
        }
      }
      return result;
    }
    __name(mergeDesc, "mergeDesc");
    function getInner(value) {
      return value?.$value ?? value?.$inner;
    }
    __name(getInner, "getInner");
    function extractKeys(data) {
      return (0, import_cosmokit.filterKeys)(data ?? {}, (key) => !key.startsWith("$"));
    }
    __name(extractKeys, "extractKeys");
    Schema2.prototype.i18n = /* @__PURE__ */ __name(function i18n(messages) {
      const schema = Schema2(this);
      const desc = mergeDesc(schema.meta.description, messages);
      if (Object.keys(desc).length) schema.meta.description = desc;
      if (schema.dict) {
        schema.dict = (0, import_cosmokit.valueMap)(schema.dict, (inner, key) => {
          return inner.i18n((0, import_cosmokit.valueMap)(messages, (data) => getInner(data)?.[key] ?? data?.[key]));
        });
      }
      if (schema.list) {
        schema.list = schema.list.map((inner, index) => {
          return inner.i18n((0, import_cosmokit.valueMap)(messages, (data = {}) => {
            if (Array.isArray(getInner(data))) return getInner(data)[index];
            if (Array.isArray(data)) return data[index];
            return extractKeys(data);
          }));
        });
      }
      if (schema.inner) {
        schema.inner = schema.inner.i18n((0, import_cosmokit.valueMap)(messages, (data) => {
          if (getInner(data)) return getInner(data);
          return extractKeys(data);
        }));
      }
      if (schema.sKey) {
        schema.sKey = schema.sKey.i18n((0, import_cosmokit.valueMap)(messages, (data) => data?.$key));
      }
      return schema;
    }, "i18n");
    Schema2.prototype.extra = /* @__PURE__ */ __name(function extra(key, value) {
      const schema = Schema2(this);
      schema.meta = { ...schema.meta, [key]: value };
      return schema;
    }, "extra");
    for (const key of ["required", "disabled", "collapse", "hidden", "loose"]) {
      Object.assign(Schema2.prototype, {
        [key](value = true) {
          const schema = Schema2(this);
          schema.meta = { ...schema.meta, [key]: value };
          return schema;
        }
      });
    }
    Schema2.prototype.deprecated = /* @__PURE__ */ __name(function deprecated() {
      const schema = Schema2(this);
      schema.meta.badges ||= [];
      schema.meta.badges.push({ text: "deprecated", type: "danger" });
      return schema;
    }, "deprecated");
    Schema2.prototype.experimental = /* @__PURE__ */ __name(function experimental() {
      const schema = Schema2(this);
      schema.meta.badges ||= [];
      schema.meta.badges.push({ text: "experimental", type: "warning" });
      return schema;
    }, "experimental");
    Schema2.prototype.pattern = /* @__PURE__ */ __name(function pattern(regexp) {
      const schema = Schema2(this);
      const pattern2 = (0, import_cosmokit.pick)(regexp, ["source", "flags"]);
      schema.meta = { ...schema.meta, pattern: pattern2 };
      return schema;
    }, "pattern");
    Schema2.prototype.simplify = /* @__PURE__ */ __name(function simplify(value) {
      if ((0, import_cosmokit.deepEqual)(value, this.meta.default, this.type === "dict")) return null;
      if ((0, import_cosmokit.isNullable)(value)) return value;
      if (this.type === "object" || this.type === "dict") {
        const result = {};
        for (const key in value) {
          const schema = this.type === "object" ? this.dict[key] : this.inner;
          const item = schema?.simplify(value[key]);
          if (this.type === "dict" || !(0, import_cosmokit.isNullable)(item)) result[key] = item;
        }
        if ((0, import_cosmokit.deepEqual)(result, this.meta.default, this.type === "dict")) return null;
        return result;
      } else if (this.type === "array" || this.type === "tuple") {
        const result = [];
        value.forEach((value2, index) => {
          const schema = this.type === "array" ? this.inner : this.list[index];
          const item = schema ? schema.simplify(value2) : value2;
          result.push(item);
        });
        return result;
      } else if (this.type === "intersect") {
        const result = {};
        for (const item of this.list) {
          Object.assign(result, item.simplify(value));
        }
        return result;
      } else if (this.type === "union") {
        for (const schema of this.list) {
          try {
            Schema2.resolve(value, schema, {});
            return schema.simplify(value);
          } catch {
          }
        }
      }
      return value;
    }, "simplify");
    Schema2.prototype.toString = /* @__PURE__ */ __name(function toString(inline) {
      return formatters[this.type]?.(this, inline) ?? `Schema<${this.type}>`;
    }, "toString");
    Schema2.prototype.role = /* @__PURE__ */ __name(function role(role, extra2) {
      const schema = Schema2(this);
      schema.meta = { ...schema.meta, role, extra: extra2 };
      return schema;
    }, "role");
    for (const key of ["default", "link", "comment", "description", "max", "min", "step"]) {
      Object.assign(Schema2.prototype, {
        [key](value) {
          const schema = Schema2(this);
          schema.meta = { ...schema.meta, [key]: value };
          return schema;
        }
      });
    }
    var resolvers = {};
    Schema2.extend = /* @__PURE__ */ __name(function extend(type, resolve2) {
      resolvers[type] = resolve2;
    }, "extend");
    Schema2.resolve = /* @__PURE__ */ __name(function resolve(data, schema, options = {}, strict = false) {
      if (!schema) return [data];
      if (options.ignore?.(data, schema)) return [data];
      if ((0, import_cosmokit.isNullable)(data) && schema.type !== "lazy") {
        if (schema.meta.required) throw new ValidationError(`missing required value`, options);
        let current = schema;
        let fallback = schema.meta.default;
        while (current?.type === "intersect" && (0, import_cosmokit.isNullable)(fallback)) {
          current = current.list[0];
          fallback = current?.meta.default;
        }
        if ((0, import_cosmokit.isNullable)(fallback)) return [data];
        data = (0, import_cosmokit.clone)(fallback);
      }
      const callback = resolvers[schema.type];
      if (!callback) throw new ValidationError(`unsupported type "${schema.type}"`, options);
      try {
        return callback(data, schema, options, strict);
      } catch (error) {
        if (!schema.meta.loose) throw error;
        return [schema.meta.default];
      }
    }, "resolve");
    Schema2.from = /* @__PURE__ */ __name(function from(source) {
      if ((0, import_cosmokit.isNullable)(source)) {
        return Schema2.any();
      } else if (["string", "number", "boolean"].includes(typeof source)) {
        return Schema2.const(source).required();
      } else if (source[kSchema]) {
        return source;
      } else if (typeof source === "function") {
        switch (source) {
          case String:
            return Schema2.string().required();
          case Number:
            return Schema2.number().required();
          case Boolean:
            return Schema2.boolean().required();
          case Function:
            return Schema2.function().required();
          default:
            return Schema2.is(source).required();
        }
      } else {
        throw new TypeError(`cannot infer schema from ${source}`);
      }
    }, "from");
    Schema2.lazy = /* @__PURE__ */ __name(function lazy(builder) {
      const toJSON2 = /* @__PURE__ */ __name(() => {
        if (!schema.inner[kSchema]) {
          schema.inner = schema.builder();
          schema.inner.meta = { ...schema.meta, ...schema.inner.meta };
        }
        return schema.inner.toJSON();
      }, "toJSON");
      const schema = new Schema2({ type: "lazy", builder, inner: { toJSON: toJSON2 } });
      return schema;
    }, "lazy");
    Schema2.natural = /* @__PURE__ */ __name(function natural() {
      return Schema2.number().step(1).min(0);
    }, "natural");
    Schema2.percent = /* @__PURE__ */ __name(function percent() {
      return Schema2.number().step(0.01).min(0).max(1).role("slider");
    }, "percent");
    Schema2.date = /* @__PURE__ */ __name(function date() {
      return Schema2.union([
        Schema2.is(Date),
        Schema2.transform(Schema2.string().role("datetime"), (value, options) => {
          const date2 = new Date(value);
          if (isNaN(+date2)) throw new ValidationError(`invalid date "${value}"`, options);
          return date2;
        }, true)
      ]);
    }, "date");
    Schema2.regExp = /* @__PURE__ */ __name(function regExp(flag = "") {
      return Schema2.union([
        Schema2.is(RegExp),
        Schema2.transform(Schema2.string().role("regexp", { flag }), (value, options) => {
          try {
            return new RegExp(value, flag);
          } catch (e) {
            throw new ValidationError(e.message, options);
          }
        }, true)
      ]);
    }, "regExp");
    Schema2.arrayBuffer = /* @__PURE__ */ __name(function arrayBuffer(encoding) {
      return Schema2.union([
        Schema2.is(ArrayBuffer),
        Schema2.is(SharedArrayBuffer),
        Schema2.transform(Schema2.any(), (value, options) => {
          if (import_cosmokit.Binary.isSource(value)) return import_cosmokit.Binary.fromSource(value);
          throw new ValidationError(`expected ArrayBufferSource but got ${value}`, options);
        }, true),
        ...encoding ? [Schema2.transform(Schema2.string(), (value, options) => {
          try {
            return encoding === "base64" ? import_cosmokit.Binary.fromBase64(value) : import_cosmokit.Binary.fromHex(value);
          } catch (e) {
            throw new ValidationError(e.message, options);
          }
        }, true)] : []
      ]);
    }, "arrayBuffer");
    Schema2.extend("lazy", (data, schema, options, strict) => {
      if (!schema.inner[kSchema]) {
        schema.inner = schema.builder();
        schema.inner.meta = { ...schema.meta, ...schema.inner.meta };
      }
      return Schema2.resolve(data, schema.inner, options, strict);
    });
    Schema2.extend("any", (data) => {
      return [data];
    });
    Schema2.extend("never", (data, _, options) => {
      throw new ValidationError(`expected nullable but got ${data}`, options);
    });
    Schema2.extend("const", (data, { value }, options) => {
      if ((0, import_cosmokit.deepEqual)(data, value)) return [value];
      throw new ValidationError(`expected ${value} but got ${data}`, options);
    });
    function checkWithinRange(data, meta, description2, options, skipMin = false) {
      const { max = Infinity, min = -Infinity } = meta;
      if (data > max) throw new ValidationError(`expected ${description2} <= ${max} but got ${data}`, options);
      if (data < min && !skipMin) throw new ValidationError(`expected ${description2} >= ${min} but got ${data}`, options);
    }
    __name(checkWithinRange, "checkWithinRange");
    Schema2.extend("string", (data, { meta }, options) => {
      if (typeof data !== "string") throw new ValidationError(`expected string but got ${data}`, options);
      if (meta.pattern) {
        const regexp = new RegExp(meta.pattern.source, meta.pattern.flags);
        if (!regexp.test(data)) throw new ValidationError(`expect string to match regexp ${regexp}`, options);
      }
      checkWithinRange(data.length, meta, "string length", options);
      return [data];
    });
    function decimalShift(data, digits) {
      const str = data.toString();
      if (str.includes("e")) return data * Math.pow(10, digits);
      const index = str.indexOf(".");
      if (index === -1) return data * Math.pow(10, digits);
      const frac = str.slice(index + 1);
      const integer = str.slice(0, index);
      if (frac.length <= digits) return +(integer + frac.padEnd(digits, "0"));
      return +(integer + frac.slice(0, digits) + "." + frac.slice(digits));
    }
    __name(decimalShift, "decimalShift");
    function isMultipleOf(data, min, step) {
      step = Math.abs(step);
      if (!/^\d+\.\d+$/.test(step.toString())) {
        return (data - min) % step === 0;
      }
      const index = step.toString().indexOf(".");
      const digits = step.toString().slice(index + 1).length;
      return Math.abs(decimalShift(data, digits) - decimalShift(min, digits)) % decimalShift(step, digits) === 0;
    }
    __name(isMultipleOf, "isMultipleOf");
    Schema2.extend("number", (data, { meta }, options) => {
      if (typeof data !== "number") throw new ValidationError(`expected number but got ${data}`, options);
      checkWithinRange(data, meta, "number", options);
      const { step } = meta;
      if (step && !isMultipleOf(data, meta.min ?? 0, step)) {
        throw new ValidationError(`expected number multiple of ${step} but got ${data}`, options);
      }
      return [data];
    });
    Schema2.extend("boolean", (data, _, options) => {
      if (typeof data === "boolean") return [data];
      throw new ValidationError(`expected boolean but got ${data}`, options);
    });
    Schema2.extend("bitset", (data, { bits, meta }, options) => {
      let value = 0, keys = [];
      if (typeof data === "number") {
        value = data;
        for (const key in bits) {
          if (data & bits[key]) {
            keys.push(key);
          }
        }
      } else if (Array.isArray(data)) {
        keys = data;
        for (const key of keys) {
          if (typeof key !== "string") throw new ValidationError(`expected string but got ${key}`, options);
          if (key in bits) value |= bits[key];
        }
      } else {
        throw new ValidationError(`expected number or array but got ${data}`, options);
      }
      if (value === meta.default) return [value];
      return [value, keys];
    });
    Schema2.extend("function", (data, _, options) => {
      if (typeof data === "function") return [data];
      throw new ValidationError(`expected function but got ${data}`, options);
    });
    Schema2.extend("is", (data, { constructor }, options) => {
      if (typeof constructor === "function") {
        if (data instanceof constructor) return [data];
        throw new ValidationError(`expected ${constructor.name} but got ${data}`, options);
      } else {
        if ((0, import_cosmokit.isNullable)(data)) {
          throw new ValidationError(`expected ${constructor} but got ${data}`, options);
        }
        let prototype = Object.getPrototypeOf(data);
        while (prototype) {
          if (prototype.constructor?.name === constructor) return [data];
          prototype = Object.getPrototypeOf(prototype);
        }
        throw new ValidationError(`expected ${constructor} but got ${data}`, options);
      }
    });
    function property(data, key, schema, options) {
      try {
        const [value, adapted] = Schema2.resolve(data[key], schema, {
          ...options,
          path: [...options.path || [], key]
        });
        if (adapted !== void 0) data[key] = adapted;
        return value;
      } catch (e) {
        if (!options?.autofix) throw e;
        delete data[key];
        return schema.meta.default;
      }
    }
    __name(property, "property");
    Schema2.extend("array", (data, { inner, meta }, options) => {
      if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
      checkWithinRange(data.length, meta, "array length", options, !(0, import_cosmokit.isNullable)(inner.meta.default));
      return [data.map((_, index) => property(data, index, inner, options))];
    });
    Schema2.extend("dict", (data, { inner, sKey }, options, strict) => {
      if (!(0, import_cosmokit.isPlainObject)(data)) throw new ValidationError(`expected object but got ${data}`, options);
      const result = {};
      for (const key in data) {
        let rKey;
        try {
          rKey = Schema2.resolve(key, sKey, options)[0];
        } catch (error) {
          if (strict) continue;
          throw error;
        }
        result[rKey] = property(data, key, inner, options);
        data[rKey] = data[key];
        if (key !== rKey) delete data[key];
      }
      return [result];
    });
    Schema2.extend("tuple", (data, { list }, options, strict) => {
      if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
      const result = list.map((inner, index) => property(data, index, inner, options));
      if (strict) return [result];
      result.push(...data.slice(list.length));
      return [result];
    });
    function merge(result, data) {
      for (const key in data) {
        if (key in result) continue;
        result[key] = data[key];
      }
    }
    __name(merge, "merge");
    Schema2.extend("object", (data, { dict }, options, strict) => {
      if (!(0, import_cosmokit.isPlainObject)(data)) throw new ValidationError(`expected object but got ${data}`, options);
      const result = {};
      for (const key in dict) {
        const value = property(data, key, dict[key], options);
        if (!(0, import_cosmokit.isNullable)(value) || key in data) {
          result[key] = value;
        }
      }
      if (!strict) merge(result, data);
      return [result];
    });
    Schema2.extend("union", (data, { list, toString: toString2 }, options, strict) => {
      const messages = [];
      for (const inner of list) {
        try {
          return Schema2.resolve(data, inner, options, strict);
        } catch (error) {
          messages.push(error);
        }
      }
      throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
    });
    Schema2.extend("intersect", (data, { list, toString: toString2 }, options, strict) => {
      if (!list.length) return [data];
      let result;
      for (const inner of list) {
        const value = Schema2.resolve(data, inner, options, true)[0];
        if ((0, import_cosmokit.isNullable)(value)) continue;
        if ((0, import_cosmokit.isNullable)(result)) {
          result = value;
        } else if (typeof result !== typeof value) {
          throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
        } else if (typeof value === "object") {
          merge(result ??= {}, value);
        } else if (result !== value) {
          throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
        }
      }
      if (!strict && (0, import_cosmokit.isPlainObject)(data)) merge(result, data);
      return [result];
    });
    Schema2.extend("transform", (data, { inner, callback, preserve }, options) => {
      const [result, adapted = data] = Schema2.resolve(data, inner, options, true);
      if (preserve) {
        return [callback(result)];
      } else {
        return [callback(result), callback(adapted)];
      }
    });
    var formatters = {};
    function defineMethod(name2, keys, format) {
      formatters[name2] = format;
      Object.assign(Schema2, {
        [name2](...args) {
          const schema = new Schema2({ type: name2 });
          keys.forEach((key, index) => {
            switch (key) {
              case "sKey":
                schema.sKey = args[index] ?? Schema2.string();
                break;
              case "inner":
                schema.inner = Schema2.from(args[index]);
                break;
              case "list":
                schema.list = args[index].map(Schema2.from);
                break;
              case "dict":
                schema.dict = (0, import_cosmokit.valueMap)(args[index], Schema2.from);
                break;
              case "bits": {
                schema.bits = {};
                for (const key2 in args[index]) {
                  if (typeof args[index][key2] !== "number") continue;
                  schema.bits[key2] = args[index][key2];
                }
                break;
              }
              case "callback": {
                const callback = schema.callback = args[index];
                callback["toJSON"] ||= () => callback.toString();
                break;
              }
              case "constructor": {
                const constructor = schema.constructor = args[index];
                if (typeof constructor === "function") {
                  ;
                  constructor["toJSON"] ||= () => constructor["name"];
                }
                break;
              }
              default:
                schema[key] = args[index];
            }
          });
          if (name2 === "object" || name2 === "dict") {
            schema.meta.default = {};
          } else if (name2 === "array" || name2 === "tuple") {
            schema.meta.default = [];
          } else if (name2 === "bitset") {
            schema.meta.default = 0;
          }
          return schema;
        }
      });
    }
    __name(defineMethod, "defineMethod");
    defineMethod("is", ["constructor"], ({ constructor }) => {
      if (typeof constructor === "function") {
        return constructor.name;
      } else {
        return constructor;
      }
    });
    defineMethod("any", [], () => "any");
    defineMethod("never", [], () => "never");
    defineMethod("const", ["value"], ({ value }) => typeof value === "string" ? JSON.stringify(value) : value);
    defineMethod("string", [], () => "string");
    defineMethod("number", [], () => "number");
    defineMethod("boolean", [], () => "boolean");
    defineMethod("bitset", ["bits"], () => "bitset");
    defineMethod("function", [], () => "function");
    defineMethod("array", ["inner"], ({ inner }) => `${inner.toString(true)}[]`);
    defineMethod("dict", ["inner", "sKey"], ({ inner, sKey }) => `{ [key: ${sKey.toString()}]: ${inner.toString()} }`);
    defineMethod("tuple", ["list"], ({ list }) => `[${list.map((inner) => inner.toString()).join(", ")}]`);
    defineMethod("object", ["dict"], ({ dict }) => {
      if (Object.keys(dict).length === 0) return "{}";
      return `{ ${Object.entries(dict).map(([key, inner]) => {
        return `${key}${inner.meta.required ? "" : "?"}: ${inner.toString()}`;
      }).join(", ")} }`;
    });
    defineMethod("union", ["list"], ({ list }, inline) => {
      const result = list.map(({ toString: format }) => format()).join(" | ");
      return inline ? `(${result})` : result;
    });
    defineMethod("intersect", ["list"], ({ list }) => {
      return `${list.map((inner) => inner.toString(true)).join(" & ")}`;
    });
    defineMethod("transform", ["inner", "callback", "preserve"], ({ inner }, isInner) => inner.toString(isInner));
    module.exports = Schema2;
  }
});

// packages/utils/src/paths.ts
import { win32 } from "node:path";
function collapseSeparators(value) {
  return value.replace(/\\{2,}/g, "\\");
}
function trimRootSeparator(value) {
  return value.length > 3 && value.endsWith("\\") ? value.slice(0, -1) : value;
}
function normalizePath(input) {
  const raw = (input ?? "").trim().replace(/\//g, "\\");
  if (!raw) return "";
  if (/^\\\\\?\\UNC\\/i.test(raw)) {
    const rest = collapseSeparators(raw.slice(8).replace(/^\\+/, ""));
    if (!rest) return "\\\\";
    return trimRootSeparator("\\\\" + rest);
  }
  if (/^\\\\\?\\/i.test(raw)) {
    const rest = collapseSeparators(raw.slice(4).replace(/^\\+/, ""));
    if (/^[a-zA-Z]:/.test(rest)) return trimRootSeparator(win32.normalize(rest));
    return trimRootSeparator("\\\\?\\" + rest);
  }
  if (/^\\\\\.\\/i.test(raw)) {
    const rest = collapseSeparators(raw.slice(4).replace(/^\\+/, ""));
    return trimRootSeparator("\\\\.\\" + rest);
  }
  if (/^\\\\/.test(raw)) {
    const rest = collapseSeparators(raw.replace(/^\\+/, ""));
    if (!rest) return "\\\\";
    return trimRootSeparator("\\\\" + rest);
  }
  return trimRootSeparator(win32.normalize(collapseSeparators(raw)));
}
function canonicalizePath(input) {
  const normalized = normalizePath(input);
  const prefixMatch = /^([a-zA-Z]:\\|\\\\)/.exec(normalized);
  const prefix = prefixMatch ? prefixMatch[1] : "";
  const rest = normalized.slice(prefix.length);
  const segments = rest.split("\\").filter((segment) => segment.length > 0).map((segment) => segment.replace(/[. ]+$/, "") || segment);
  return prefix + segments.join("\\");
}
function hasParentSegment(input) {
  return input.split(/[\\/]/).some((segment) => segment === "..");
}
function pathKey(input) {
  return normalizePath(input).toLowerCase();
}
function isAbsolutePath(input) {
  const path2 = normalizePath(input);
  if (!path2) return false;
  if (/^[a-zA-Z]:\\/.test(path2)) return true;
  if (!path2.startsWith("\\\\")) return false;
  if (path2.startsWith("\\\\?\\") || path2.startsWith("\\\\.\\")) return false;
  return path2.slice(2).split("\\").filter(Boolean).length >= 2;
}
function isSubPath(parent, child) {
  const p = pathKey(parent);
  const c = pathKey(child);
  if (p === c) return true;
  const prefix = p.endsWith("\\") ? p : p + "\\";
  return c.startsWith(prefix);
}
function toLongPath(input) {
  const path2 = normalizePath(input);
  if (!path2) return path2;
  if (path2.startsWith("\\\\?\\") || path2.startsWith("\\\\.\\")) return path2;
  if (path2.startsWith("\\\\")) {
    if (path2.slice(2).split("\\").filter(Boolean).length < 2) return path2;
    return "\\\\?\\UNC\\" + path2.slice(2);
  }
  if (/^[a-zA-Z]:\\/.test(path2)) return "\\\\?\\" + path2;
  return path2;
}
function driveOf(input) {
  const match = /^([a-zA-Z]:)/.exec(normalizePath(input));
  return match ? match[1].toUpperCase() : "";
}
function parentPath(input) {
  const path2 = normalizePath(input);
  const dir = win32.dirname(path2);
  return dir === path2 ? path2 : dir;
}
function depthOf(input) {
  const path2 = normalizePath(input);
  return path2.split("\\").filter(Boolean).length - 1;
}
function isVirtualPath(input) {
  return /^(HKEY_|HKLM|HKCU|HKCR|HKU|reg:|task:|shell:|cmd:)/i.test(input);
}
function ellipsis(input, max = 80) {
  if (input.length <= max) return input;
  const keep = Math.max(4, Math.floor((max - 3) / 2));
  return input.slice(0, keep) + "..." + input.slice(input.length - keep);
}
var init_paths = __esm({
  "packages/utils/src/paths.ts"() {
    "use strict";
  }
});

// packages/utils/src/utils.ts
async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = new Array(Math.max(1, Math.min(limit, items.length))).fill(null).map(async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}
function errorMessage(error) {
  if (error instanceof Error) {
    const code = error.code;
    return code ? `${code}: ${error.message}` : error.message;
  }
  return String(error);
}
function errorCode(error) {
  return error?.code;
}
function sleep(ms, signal) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}
function abortError(message = "aborted") {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}
function isAbortError(error) {
  return error instanceof Error && (error.name === "AbortError" || error.code === "ABORT_ERR");
}
var Pool;
var init_utils = __esm({
  "packages/utils/src/utils.ts"() {
    "use strict";
    Pool = class {
      constructor(limit) {
        this.limit = limit;
      }
      running = 0;
      queue = [];
      async run(task) {
        if (this.running >= this.limit) {
          await new Promise((resolve) => this.queue.push(resolve));
        }
        this.running++;
        try {
          return await task();
        } finally {
          this.running--;
          const next = this.queue.shift();
          if (next) next();
        }
      }
    };
  }
});

// packages/utils/src/walk-index.ts
function createWalkIndex(maxDirectories = 4096) {
  return { dirs: /* @__PURE__ */ new Map(), maxDirectories: Math.max(1, Math.trunc(maxDirectories) || 4096), hits: 0, misses: 0, invalidations: 0 };
}
function walkIndexKey(dir) {
  return dir.replace(/\//g, "\\").toLowerCase();
}
function touchWalkIndexEntry(index, key, entry) {
  index.dirs.delete(key);
  entry.touchedAt = Date.now();
  index.dirs.set(key, entry);
  while (index.dirs.size > index.maxDirectories) {
    const oldest = index.dirs.keys().next().value;
    if (oldest === void 0) break;
    index.dirs.delete(oldest);
  }
}
function walkIndexStats(index) {
  return { hits: index.hits, misses: index.misses, invalidations: index.invalidations, entries: index.dirs.size };
}
function clearWalkIndex(index) {
  index.dirs.clear();
}
var init_walk_index = __esm({
  "packages/utils/src/walk-index.ts"() {
    "use strict";
  }
});

// packages/utils/src/walk.ts
import { promises as fs } from "node:fs";
function isLink(entry) {
  return entry.isSymbolicLink();
}
async function* walk(root, options = {}) {
  const maxDepth = options.maxDepth ?? 32;
  const maxEntries = options.maxEntries ?? Number.POSITIVE_INFINITY;
  const concurrency = options.concurrency ?? 24;
  const start = normalizePath(root);
  const stack = [{ dir: start, depth: 0 }];
  let produced = 0;
  while (stack.length) {
    if (options.signal?.aborted) return;
    const { dir, depth } = stack.pop();
    let entries;
    const index = options.index;
    if (index) {
      const key = walkIndexKey(dir);
      const info = await fs.stat(toLongPath(dir)).catch(() => void 0);
      const cached = info ? index.dirs.get(key) : void 0;
      if (cached && info && cached.mtimeMs === info.mtimeMs && cached.ctimeMs === info.ctimeMs) {
        index.hits++;
        touchWalkIndexEntry(index, key, cached);
        entries = cached.dirs.map((entry) => ({
          name: entry.name,
          isDirectory: () => entry.isDirectory,
          isFile: () => entry.isFile,
          isSymbolicLink: () => entry.isSymbolicLink
        }));
      } else {
        try {
          const raw = await fs.readdir(toLongPath(dir), { withFileTypes: true });
          if (info) {
            if (cached) index.invalidations++;
            index.misses++;
            touchWalkIndexEntry(index, key, {
              mtimeMs: info.mtimeMs,
              ctimeMs: info.ctimeMs,
              dirs: raw.map((entry) => ({
                name: entry.name,
                isDirectory: entry.isDirectory(),
                isFile: entry.isFile(),
                isSymbolicLink: entry.isSymbolicLink()
              })),
              touchedAt: Date.now()
            });
          }
          entries = raw;
        } catch (error) {
          options.onError?.(dir, error);
          continue;
        }
      }
    } else {
      try {
        entries = await fs.readdir(toLongPath(dir), { withFileTypes: true });
      } catch (error) {
        options.onError?.(dir, error);
        continue;
      }
    }
    const files = [];
    const subdirs = [];
    for (const entry of entries) {
      if (isLink(entry) && !options.followLinks) {
        options.onSkip?.(dir + "\\" + entry.name, "link");
        continue;
      }
      const full = dir + "\\" + entry.name;
      if (entry.isDirectory()) {
        if (depth + 1 > maxDepth) {
          options.onSkip?.(full, "max-depth");
          continue;
        }
        if (options.shouldEnter && !options.shouldEnter(full, depth + 1)) continue;
        subdirs.push(full);
      } else if (entry.isFile()) {
        files.push(entry);
      }
    }
    const stats = await mapLimit(files, concurrency, async (entry) => {
      const target = dir + "\\" + entry.name;
      try {
        return await fs.lstat(toLongPath(target));
      } catch (error) {
        options.onError?.(target, error);
        return null;
      }
    });
    for (let i = 0; i < files.length; i++) {
      if (produced++ >= maxEntries) {
        options.onSkip?.(dir + "\\" + files[i].name, "max-entries");
        return;
      }
      const stat2 = stats[i];
      yield {
        path: dir + "\\" + files[i].name,
        name: files[i].name,
        isDirectory: false,
        size: stat2?.size ?? 0,
        mtimeMs: stat2?.mtimeMs ?? 0,
        depth: depth + 1
      };
    }
    for (let i = 0; i < subdirs.length; i++) {
      if (produced++ >= maxEntries) {
        options.onSkip?.(subdirs[i], "max-entries");
        return;
      }
      yield {
        path: subdirs[i],
        name: subdirs[i].slice(subdirs[i].lastIndexOf("\\") + 1),
        isDirectory: true,
        size: 0,
        mtimeMs: 0,
        depth: depth + 1
      };
    }
    for (let i = subdirs.length - 1; i >= 0; i--) {
      stack.push({ dir: subdirs[i], depth: depth + 1 });
    }
  }
}
async function folderSize(root, options = {}) {
  const result = { bytes: 0, files: 0, dirs: 0, errors: 0, truncated: false };
  try {
    for await (const entry of walk(root, {
      ...options,
      onError: (path2, error) => {
        result.errors++;
        options.onError?.(path2, error);
      },
      onSkip: (path2, reason) => {
        if (reason !== "link") result.truncated = true;
        options.onSkip?.(path2, reason);
      }
    })) {
      if (entry.isDirectory) {
        result.dirs++;
        continue;
      }
      result.files++;
      result.bytes += entry.size;
    }
  } catch (error) {
    result.errors++;
    options.onError?.(root, error);
  }
  return result;
}
async function exists(path2) {
  try {
    await fs.lstat(toLongPath(path2));
    return true;
  } catch {
    return false;
  }
}
async function safeStat(path2) {
  try {
    return await fs.stat(toLongPath(path2));
  } catch {
    return null;
  }
}
async function safeLstat(path2) {
  try {
    return await fs.lstat(toLongPath(path2));
  } catch {
    return null;
  }
}
async function removeEmptyDir(path2) {
  try {
    await fs.rmdir(toLongPath(path2));
    return true;
  } catch (error) {
    const code = error.code;
    if (code === "ENOTEMPTY" || code === "EEXIST") return false;
    return false;
  }
}
var init_walk = __esm({
  "packages/utils/src/walk.ts"() {
    "use strict";
    init_paths();
    init_utils();
    init_walk_index();
  }
});

// packages/utils/src/fs-ops.ts
import { promises as fs2 } from "node:fs";
async function findLinkAncestor(target, stopAt) {
  const boundary = stopAt ? normalizePath(stopAt).toLowerCase().replace(/\\+$/, "") : void 0;
  let current = normalizePath(target);
  current = current.slice(0, current.lastIndexOf("\\"));
  let guard = 0;
  while (current && guard++ < 64) {
    const lower = current.toLowerCase();
    if (boundary && (lower === boundary || !lower.startsWith(boundary + "\\"))) break;
    try {
      const stat2 = await fs2.lstat(toLongPath(current));
      if (stat2.isSymbolicLink()) return current;
    } catch {
    }
    const index = current.lastIndexOf("\\");
    if (index <= 2) break;
    current = current.slice(0, index);
  }
  return void 0;
}
async function measurePath(target) {
  const long = toLongPath(target);
  let stat2;
  try {
    stat2 = await fs2.lstat(long);
  } catch {
    return 0;
  }
  if (!stat2.isDirectory()) return stat2.size;
  let total = 0;
  const stack = [target];
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fs2.readdir(toLongPath(dir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = dir.endsWith("\\") ? dir + entry.name : dir + "\\" + entry.name;
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        try {
          total += (await fs2.lstat(toLongPath(full))).size;
        } catch {
        }
      }
    }
  }
  return total;
}
async function inspectPath(target) {
  try {
    const stat2 = await fs2.lstat(toLongPath(target));
    const isLink2 = stat2.isSymbolicLink() || (stat2.mode & LINK_FLAG) !== 0;
    return { exists: true, isDirectory: stat2.isDirectory() && !isLink2, isLink: isLink2, size: stat2.size };
  } catch {
    return { exists: false, isDirectory: false, isLink: false, size: 0 };
  }
}
async function clearDirectory(target, options = {}) {
  const meta = await inspectPath(target);
  if (!meta.exists || !meta.isDirectory) return { bytes: 0, skippedLinks: 0, failed: [], cancelled: false };
  let entries;
  try {
    entries = await fs2.readdir(toLongPath(target), { withFileTypes: true });
  } catch {
    return { bytes: 0, skippedLinks: 0, failed: [target], cancelled: false };
  }
  let bytes = 0;
  let skippedLinks = 0;
  const failed = [];
  for (const entry of entries) {
    if (options.signal?.aborted) {
      return { bytes, skippedLinks, failed, cancelled: true };
    }
    const child = target.endsWith("\\") ? target + entry.name : target + "\\" + entry.name;
    try {
      const result = await deletePath(child, { recursive: true, retries: options.retries ?? 2 });
      bytes += result.bytes;
      if (result.linkOnly) skippedLinks++;
    } catch {
      failed.push(child);
    }
  }
  return { bytes, skippedLinks, failed, cancelled: false };
}
async function deletePath(target, options = {}) {
  const meta = await inspectPath(target);
  if (!meta.exists) return { bytes: 0, linkOnly: false };
  if (meta.isLink) {
    try {
      await fs2.unlink(toLongPath(target));
      return { bytes: 0, linkOnly: true };
    } catch (error) {
      if (errorCode(error) === "EISDIR" || errorCode(error) === "EPERM") {
        await fs2.rmdir(toLongPath(target));
        return { bytes: 0, linkOnly: true };
      }
      throw error;
    }
  }
  if (!meta.isDirectory) {
    try {
      await fs2.unlink(toLongPath(target));
      return { bytes: meta.size, linkOnly: false };
    } catch (error) {
      if (errorCode(error) === "EPERM" || errorCode(error) === "EACCES") {
        try {
          await fs2.chmod(toLongPath(target), 438);
          await fs2.unlink(toLongPath(target));
          return { bytes: meta.size, linkOnly: false };
        } catch {
          throw error;
        }
      }
      throw error;
    }
  }
  const bytes = await measurePath(target);
  const retries = options.retries ?? 2;
  if (options.recursive === false) {
    let attempt2 = 0;
    while (true) {
      try {
        await fs2.rmdir(toLongPath(target));
        return { bytes, linkOnly: false };
      } catch (error) {
        attempt2++;
        if ((errorCode(error) === "EPERM" || errorCode(error) === "EACCES") && attempt2 <= retries) {
          await clearReadonly(target);
          try {
            await fs2.chmod(toLongPath(target), 511);
          } catch {
          }
          continue;
        }
        throw error;
      }
    }
  }
  let attempt = 0;
  while (true) {
    try {
      await fs2.rm(toLongPath(target), { recursive: true, force: false, maxRetries: 2 });
      return { bytes, linkOnly: false };
    } catch (error) {
      attempt++;
      if ((errorCode(error) === "EPERM" || errorCode(error) === "EACCES") && attempt <= retries) {
        await clearReadonly(target);
        continue;
      }
      throw error;
    }
  }
}
async function clearReadonly(root) {
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fs2.readdir(toLongPath(dir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = dir + "\\" + entry.name;
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        stack.push(full);
      } else {
        try {
          await fs2.chmod(toLongPath(full), 438);
        } catch {
        }
      }
    }
  }
}
async function moveFile(source, target) {
  try {
    await fs2.rename(toLongPath(source), toLongPath(target));
  } catch (error) {
    if (errorCode(error) !== "EXDEV") throw error;
    await fs2.copyFile(toLongPath(source), toLongPath(target));
    await fs2.unlink(toLongPath(source));
  }
}
function describeDeleteError(error) {
  const code = errorCode(error);
  switch (code) {
    case "EBUSY":
      return "\u6587\u4EF6\u6B63\u88AB\u5176\u5B83\u7A0B\u5E8F\u5360\u7528\uFF08EBUSY\uFF09\uFF0C\u5DF2\u8DF3\u8FC7\uFF0C\u4E0D\u4F1A\u5F3A\u5236\u5220\u9664";
    case "EPERM":
      return "\u6743\u9650\u4E0D\u8DB3\u6216\u6587\u4EF6\u88AB\u5360\u7528\uFF08EPERM\uFF09\uFF0C\u5DF2\u8DF3\u8FC7\uFF0C\u4E0D\u4F1A\u5F3A\u5236\u5220\u9664";
    case "EACCES":
      return "\u6CA1\u6709\u8BBF\u95EE\u6743\u9650";
    case "ENOENT":
      return "\u8DEF\u5F84\u5DF2\u4E0D\u5B58\u5728";
    case "ENOTEMPTY":
      return "\u76EE\u5F55\u975E\u7A7A\uFF08\u53EF\u80FD\u6709\u65B0\u6587\u4EF6\u5199\u5165\uFF09";
    case "ENAMETOOLONG":
      return "\u8DEF\u5F84\u8FC7\u957F";
    default:
      return errorMessage(error);
  }
}
var LINK_FLAG;
var init_fs_ops = __esm({
  "packages/utils/src/fs-ops.ts"() {
    "use strict";
    init_utils();
    init_paths();
    LINK_FLAG = 1024;
  }
});

// packages/utils/src/sqlite.ts
import { stat } from "node:fs/promises";
async function loadSqlite() {
  if (sqliteModule !== void 0) return sqliteModule ?? void 0;
  try {
    const module = await import("node:sqlite");
    sqliteModule = module;
    return module;
  } catch {
    sqliteModule = null;
    return void 0;
  }
}
async function compactSqlite(target) {
  const before = await stat(target).then((info) => info.size).catch(() => 0);
  if (!before) throw new Error("\u6570\u636E\u5E93\u4E0D\u5B58\u5728\u6216\u65E0\u6CD5\u8BFB\u53D6");
  const sqlite = await loadSqlite();
  if (!sqlite) {
    throw new Error("\u5F53\u524D\u8FD0\u884C\u65F6\u4E0D\u652F\u6301 SQLite VACUUM\uFF08\u9700\u8981 Node 22.5+ \u7684 node:sqlite\uFF09");
  }
  const database = new sqlite.DatabaseSync(target);
  try {
    database.exec("VACUUM");
  } finally {
    database.close();
  }
  const after = await stat(target).then((info) => info.size).catch(() => before);
  return { before, after, freed: Math.max(0, before - after) };
}
async function sqliteAvailable() {
  return !!await loadSqlite();
}
var sqliteModule;
var init_sqlite = __esm({
  "packages/utils/src/sqlite.ts"() {
    "use strict";
  }
});

// packages/utils/src/proc.ts
import { execFile } from "node:child_process";
import { promises as fs3 } from "node:fs";
import { promisify } from "node:util";
function registryBrokerBridge() {
  const bridge = globalThis.__cordcleanRegistryBroker;
  return bridge && typeof bridge.call === "function" ? bridge : void 0;
}
async function runCommand(file, args, options = {}) {
  try {
    const { stdout, stderr } = await execFileAsync(file, args, {
      timeout: options.timeout ?? 3e4,
      maxBuffer: options.maxBuffer ?? 16 * 1024 * 1024,
      cwd: options.cwd,
      signal: options.signal,
      windowsHide: true,
      encoding: "utf8"
    });
    return { ok: true, code: 0, stdout: String(stdout ?? ""), stderr: String(stderr ?? "") };
  } catch (error) {
    const err = error;
    return {
      ok: false,
      code: typeof err.code === "number" ? err.code : 1,
      stdout: String(err.stdout ?? ""),
      stderr: String(err.stderr ?? err.message ?? "")
    };
  }
}
async function powershell(script, options = {}) {
  const bridge = registryBrokerBridge();
  if (bridge) {
    return await bridge.call("powershell", [script, { timeout: options.timeout, maxBuffer: options.maxBuffer, cwd: options.cwd }]);
  }
  const wrapped = `$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;${script}`;
  return runCommand(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", wrapped],
    { timeout: options.timeout ?? 6e4, maxBuffer: options.maxBuffer, cwd: options.cwd, signal: options.signal }
  );
}
async function reg(args, options = {}) {
  const bridge = registryBrokerBridge();
  if (bridge) {
    return await bridge.call("reg", [args, { timeout: options.timeout }]);
  }
  return runCommand("reg.exe", args, { timeout: options.timeout ?? 15e3, ...options });
}
async function ensureBackupDir(dir) {
  const bridge = registryBrokerBridge();
  if (bridge) {
    await bridge.call("backup.ensureDir", [dir]);
    return;
  }
  await fs3.mkdir(dir, { recursive: true });
}
async function regQuery(key, valueName) {
  const args = ["query", key];
  if (valueName) args.push("/v", valueName);
  const result = await reg(args);
  return result.ok ? result.stdout : "";
}
async function regExport(key, file) {
  const result = await reg(["export", key, file, "/y"]);
  return result.ok;
}
async function regDeleteKey(key) {
  const result = await reg(["delete", key, "/f"]);
  return result.ok;
}
async function regDeleteValue(key, valueName) {
  const result = await reg(["delete", key, "/v", valueName, "/f"]);
  return result.ok;
}
async function regAddValue(key, valueName, type, value) {
  const result = await reg(["add", key, "/v", valueName, "/t", type, "/d", value, "/f"]);
  return result.ok;
}
function parseRegValues(output) {
  const result = [];
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^HKEY_/i.test(line)) continue;
    const match = /^(.+?)\s{2,}(REG_[A-Z_]+)\s{2,}(.*)$/.exec(line);
    if (match) {
      result.push({ name: match[1].trim(), type: match[2], value: match[3].trim() });
    }
  }
  return result;
}
function parseRegSubKeys(output) {
  return output.split(/\r?\n/).map((line) => line.trim()).filter((line) => /^HKEY_/i.test(line));
}
var execFileAsync;
var init_proc = __esm({
  "packages/utils/src/proc.ts"() {
    "use strict";
    execFileAsync = promisify(execFile);
  }
});

// packages/utils/src/hash.ts
import { createHash } from "node:crypto";
import { createReadStream, promises as fs4 } from "node:fs";
function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}
async function hashFile(file, sampleBytes) {
  const hash = createHash("sha256");
  if (sampleBytes && sampleBytes > 0) {
    const handle = await fs4.open(file, "r");
    try {
      const buffer2 = Buffer.alloc(sampleBytes);
      const { bytesRead } = await handle.read(buffer2, 0, sampleBytes, 0);
      hash.update(buffer2.subarray(0, bytesRead));
    } finally {
      await handle.close();
    }
    return hash.digest("hex");
  }
  await new Promise((resolve, reject) => {
    const stream = createReadStream(file);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve());
  });
  return hash.digest("hex");
}
var init_hash = __esm({
  "packages/utils/src/hash.ts"() {
    "use strict";
  }
});

// packages/utils/src/log-file.ts
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync
} from "node:fs";
import path from "node:path";
function configureLogFile(options) {
  flushLogDedupe();
  flushLogFile();
  const dir = path.resolve(options.dir);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, options.file ?? "cordclean.log");
  const maxBytes = Math.max(4 * 1024, Math.trunc(options.maxBytes ?? DEFAULT_MAX_BYTES));
  const keep = Math.max(1, Math.trunc(options.keep ?? DEFAULT_KEEP));
  configured = { dir, file, maxBytes, keep };
  dedupeWindowMs = Math.max(0, Math.trunc(options.dedupeWindowMs ?? DEFAULT_DEDUPE_WINDOW_MS));
  rotateIfNeeded();
  cleanupLegacyLogs(dir, options.retainDays ?? DEFAULT_RETAIN_DAYS, file);
  if (!exitHooked) {
    exitHooked = true;
    process.once("exit", () => {
      flushLogDedupe();
      flushLogFile();
    });
  }
}
function logFilePath() {
  return configured?.file;
}
function logDirPath() {
  return configured?.dir;
}
function onLogEvent(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function appendLogEvent(input) {
  const entry = {
    ts: input.ts ?? (/* @__PURE__ */ new Date()).toISOString(),
    level: input.level,
    scope: input.scope || "app",
    message: redactLogText(input.message ?? ""),
    ...input.fields ? { fields: sanitizeFields(input.fields) } : {},
    ...input.requestId ? { requestId: input.requestId } : {},
    ...input.pluginId ? { pluginId: input.pluginId } : {}
  };
  if (dedupeWindowMs > 0) {
    const key = `${entry.level}\0${entry.scope}\0${entry.message}`;
    const pending = dedupePending.get(key);
    if (pending) {
      pending.count += 1;
      pending.last = entry;
      return entry;
    }
    const timer = setTimeout(() => flushDedupeKey(key), dedupeWindowMs);
    timer.unref?.();
    dedupePending.set(key, { count: 1, last: entry, timer });
  }
  writeAndEmit(entry);
  return entry;
}
function flushLogDedupe() {
  for (const key of [...dedupePending.keys()]) flushDedupeKey(key);
}
function flushDedupeKey(key) {
  const pending = dedupePending.get(key);
  if (!pending) return;
  dedupePending.delete(key);
  clearTimeout(pending.timer);
  if (pending.count <= 1) return;
  const summary = {
    ...pending.last,
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    fields: { ...pending.last.fields ?? {}, repeat: pending.count }
  };
  writeAndEmit(summary);
}
function writeAndEmit(entry) {
  if (configured) {
    const line = JSON.stringify(entry) + "\n";
    buffer.push(line);
    bufferBytes += Buffer.byteLength(line, "utf8");
    if (bufferBytes >= FLUSH_BYTES) {
      flushLogFile();
    } else if (!flushTimer) {
      flushTimer = setTimeout(() => flushLogFile(), FLUSH_INTERVAL_MS);
      flushTimer.unref?.();
    }
  }
  for (const listener of listeners) {
    try {
      listener(entry);
    } catch {
    }
  }
}
function flushLogFile() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = void 0;
  }
  if (!configured || !buffer.length) return;
  const payload = buffer.join("");
  buffer = [];
  bufferBytes = 0;
  try {
    rotateIfNeeded();
    appendFileSync(configured.file, payload, "utf8");
  } catch {
  }
}
function readLogEntries(limit = 200) {
  flushLogDedupe();
  flushLogFile();
  if (!configured) return [];
  try {
    if (!existsSync(configured.file)) return [];
    const count = Math.max(1, Math.min(5e3, Math.trunc(limit)));
    const text = readFileSync(configured.file, "utf8");
    const lines = text.trimEnd().split(/\r?\n/).filter(Boolean).slice(-count);
    const entries = [];
    for (const line of lines) {
      const parsed2 = parseLegacyLine(line);
      if (parsed2) entries.push(parsed2);
    }
    return entries;
  } catch {
    return [];
  }
}
function formatLogEntry(entry) {
  const fields = entry.fields ? " " + JSON.stringify(entry.fields) : "";
  return `${entry.ts} [${entry.level}] [${entry.scope}] ${entry.message}${fields}`;
}
function readLogLines(limit = 200) {
  return readLogEntries(limit).map(formatLogEntry);
}
function logFileSize() {
  flushLogFile();
  if (!configured) return 0;
  try {
    return existsSync(configured.file) ? statSync(configured.file).size : 0;
  } catch {
    return 0;
  }
}
function redactLogText(text) {
  return String(text).replace(/sk-[A-Za-z0-9_-]{10,}/g, "sk-<redacted>").replace(/("?(?:apiKey|api_key|x-api-key|token|authorization|password|secret)"?\s*[:=]\s*)("[^"]*"|[^,\s}]+)/gi, "$1<redacted>").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer <redacted>");
}
function sanitizeFields(fields) {
  const result = {};
  for (const [key, value] of Object.entries(fields).slice(0, 60)) {
    if (SENSITIVE_KEY.test(key)) {
      result[key] = "<redacted>";
      continue;
    }
    result[key] = sanitizeValue(value, 0);
  }
  return result;
}
function sanitizeValue(value, depth) {
  if (value === null || value === void 0) return value;
  if (typeof value === "string") {
    const redacted = redactLogText(value);
    return redacted.length > 500 ? redacted.slice(0, 500) + "\u2026" : redacted;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (depth >= 3) return "<object>";
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    return sanitizeFields(value);
  }
  return String(value);
}
function parseLegacyLine(line) {
  if (line.startsWith("{")) {
    try {
      const data = JSON.parse(line);
      if (data && typeof data === "object" && typeof data.message === "string") {
        return {
          ts: typeof data.ts === "string" ? data.ts : (/* @__PURE__ */ new Date()).toISOString(),
          level: isLogLevel(data.level) ? data.level : "info",
          scope: String(data.scope ?? "app"),
          message: String(data.message),
          ...data.fields && typeof data.fields === "object" ? { fields: data.fields } : {},
          ...data.requestId ? { requestId: String(data.requestId) } : {},
          ...data.pluginId ? { pluginId: String(data.pluginId) } : {}
        };
      }
    } catch {
    }
  }
  const timeMatch = line.match(/^(\d{4}-\d{2}-\d{2}T\S+?)\s/);
  const levelMatch = line.match(/\[(error|warn|info|debug)\]/i);
  return {
    ts: timeMatch?.[1] ?? (/* @__PURE__ */ new Date()).toISOString(),
    level: isLogLevel(levelMatch?.[1].toLowerCase()) ? levelMatch[1].toLowerCase() : "info",
    scope: "legacy",
    message: line
  };
}
function isLogLevel(value) {
  return value === "debug" || value === "info" || value === "warn" || value === "error";
}
function rotateIfNeeded() {
  if (!configured) return;
  const { file, maxBytes, keep } = configured;
  try {
    if (!existsSync(file) || statSync(file).size <= maxBytes) return;
    const oldest = `${file}.${keep}`;
    if (existsSync(oldest)) rmSync(oldest, { force: true });
    for (let index = keep - 1; index >= 1; index -= 1) {
      const from = `${file}.${index}`;
      const to = `${file}.${index + 1}`;
      if (existsSync(from)) {
        try {
          renameSync(from, to);
        } catch {
        }
      }
    }
    renameSync(file, `${file}.1`);
  } catch {
  }
}
function cleanupLegacyLogs(dir, retainDays, currentFile) {
  if (!retainDays || retainDays <= 0) return;
  const cutoff = Date.now() - retainDays * 24 * 60 * 60 * 1e3;
  try {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (full === currentFile) continue;
      const legacyApp = /^app-\d{4}-\d{2}-\d{2}\.log(\.\d+)?$/.test(entry);
      const legacyDiagnostics = /^diagnostics-.+\.txt$/i.test(entry);
      const rotated = entry.startsWith(path.basename(currentFile) + ".");
      if (!legacyApp && !legacyDiagnostics && !rotated) continue;
      try {
        if (statSync(full).mtimeMs < cutoff) rmSync(full, { force: true });
      } catch {
      }
    }
  } catch {
  }
}
var DEFAULT_MAX_BYTES, DEFAULT_KEEP, DEFAULT_RETAIN_DAYS, DEFAULT_DEDUPE_WINDOW_MS, FLUSH_BYTES, FLUSH_INTERVAL_MS, configured, buffer, bufferBytes, flushTimer, exitHooked, dedupeWindowMs, dedupePending, listeners, SENSITIVE_KEY;
var init_log_file = __esm({
  "packages/utils/src/log-file.ts"() {
    "use strict";
    DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
    DEFAULT_KEEP = 2;
    DEFAULT_RETAIN_DAYS = 14;
    DEFAULT_DEDUPE_WINDOW_MS = 3e3;
    FLUSH_BYTES = 64 * 1024;
    FLUSH_INTERVAL_MS = 100;
    buffer = [];
    bufferBytes = 0;
    exitHooked = false;
    dedupeWindowMs = 0;
    dedupePending = /* @__PURE__ */ new Map();
    listeners = /* @__PURE__ */ new Set();
    SENSITIVE_KEY = /(api[-_]?key|token|authorization|password|secret)/i;
  }
});

// packages/utils/src/restart-manager.ts
import { promises as fs5 } from "node:fs";
import os from "node:os";
import nodePath from "node:path";
function normalizePath2(value) {
  return String(value ?? "").replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
}
function parseRestartManagerResults(raw, requestedPaths) {
  const result = /* @__PURE__ */ new Map();
  let rows = [];
  try {
    const parsed2 = JSON.parse(String(raw ?? "").trim());
    rows = Array.isArray(parsed2) ? parsed2 : parsed2 && typeof parsed2 === "object" ? [parsed2] : [];
  } catch {
    rows = [];
  }
  for (const row of rows) {
    if (!row || typeof row !== "object" || typeof row.path !== "string") continue;
    const path2 = row.path;
    const state = row.state === "busy" || row.state === "clear" ? row.state : "unknown";
    const processes = Array.isArray(row.processes) ? row.processes.flatMap((item) => {
      const pid = Number(item?.pid);
      if (!Number.isInteger(pid) || pid <= 0) return [];
      return [{ pid, appName: String(item.appName ?? "").slice(0, 256), ...item.serviceName ? { serviceName: String(item.serviceName).slice(0, 64) } : {}, restartable: item.restartable === true }];
    }) : [];
    result.set(normalizePath2(path2), { path: path2, state, processes, ...row.error ? { error: String(row.error).slice(0, 300) } : {} });
  }
  for (const path2 of requestedPaths) {
    const key = normalizePath2(path2);
    if (!result.has(key)) result.set(key, { path: path2, state: "unknown", processes: [], error: "Restart Manager \u672A\u8FD4\u56DE\u8BE5\u6587\u4EF6\u7684\u7ED3\u679C" });
  }
  return result;
}
async function queryRestartManagerFiles(paths, options = {}) {
  const unique = [...new Map(paths.map((value) => [normalizePath2(value), String(value)])).values()].filter(Boolean);
  const all = /* @__PURE__ */ new Map();
  if (process.platform !== "win32") {
    for (const path2 of unique) all.set(normalizePath2(path2), { path: path2, state: "unknown", processes: [], error: "Restart Manager \u4EC5\u652F\u6301 Windows" });
    return all;
  }
  if (!unique.length) return all;
  const pathsFile = nodePath.join(os.tmpdir(), `cordclean-rm-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  try {
    await fs5.writeFile(pathsFile, JSON.stringify(unique), "utf8");
    const script = SCRIPT.replace("__PATHS_FILE__", pathsFile.replace(/'/g, "''"));
    let response = await powershell(script, {
      timeout: options.timeoutMs ?? 12e4,
      maxBuffer: 16 * 1024 * 1024,
      signal: options.signal
    });
    if (!response.ok && !options.signal?.aborted) {
      response = await powershell(script, {
        timeout: options.timeoutMs ?? 12e4,
        maxBuffer: 16 * 1024 * 1024,
        signal: options.signal
      });
    }
    if (options.signal?.aborted) {
      for (const path2 of unique) all.set(normalizePath2(path2), { path: path2, state: "unknown", processes: [], error: "Restart Manager \u67E5\u8BE2\u5DF2\u53D6\u6D88" });
    } else if (!response.ok) {
      for (const path2 of unique) all.set(normalizePath2(path2), { path: path2, state: "unknown", processes: [], error: response.stderr || "PowerShell \u8C03\u7528\u5931\u8D25" });
    } else {
      const parsed2 = parseRestartManagerResults(response.stdout, unique);
      for (const [key, value] of parsed2) all.set(key, value);
    }
  } catch (error) {
    for (const path2 of unique) {
      all.set(normalizePath2(path2), { path: path2, state: "unknown", processes: [], error: error instanceof Error ? error.message : String(error) });
    }
  } finally {
    await fs5.rm(pathsFile, { force: true }).catch(() => {
    });
  }
  return all;
}
var SCRIPT;
var init_restart_manager = __esm({
  "packages/utils/src/restart-manager.ts"() {
    "use strict";
    init_proc();
    SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$paths = [IO.File]::ReadAllText('__PATHS_FILE__') | ConvertFrom-Json
$source = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class CordCleanRestartManager {
  [StructLayout(LayoutKind.Sequential)] public struct RM_FILETIME { public uint dwLowDateTime; public uint dwHighDateTime; }
  [StructLayout(LayoutKind.Sequential)] public struct RM_UNIQUE_PROCESS { public int dwProcessId; public RM_FILETIME ProcessStartTime; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct RM_PROCESS_INFO {
    public RM_UNIQUE_PROCESS Process;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string strAppName;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=64)] public string strServiceShortName;
    public uint ApplicationType; public uint AppStatus; public uint TSSessionId;
    [MarshalAs(UnmanagedType.Bool)] public bool bRestartable;
  }
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmStartSession(out uint handle, int flags, string key);
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmRegisterResources(uint handle, uint fileCount, string[] files, uint appCount, IntPtr apps, uint serviceCount, string[] services);
  [DllImport("rstrtmgr.dll")] static extern int RmGetList(uint handle, out uint needed, ref uint count, [In,Out] RM_PROCESS_INFO[] infos, out uint rebootReasons);
  [DllImport("rstrtmgr.dll")] static extern int RmEndSession(uint handle);
  public static object[] Query(string[] paths) {
    var output = new List<object>();
    foreach (var path in paths) {
      uint session = 0; bool started = false;
      var state = "unknown"; var error = "Restart Manager query failed";
      var processes = new List<Dictionary<string, object>>();
      try {
        var key = Guid.NewGuid().ToString("N");
        int rc = RmStartSession(out session, 0, key);
        if (rc != 0) { error = "RmStartSession=" + rc; }
        else {
          started = true;
          rc = RmRegisterResources(session, 1, new string[] { path }, 0, IntPtr.Zero, 0, null);
          if (rc != 0) { error = "RmRegisterResources=" + rc; }
          else {
            uint needed = 0, count = 0, reboot = 0;
            rc = RmGetList(session, out needed, ref count, null, out reboot);
            if (rc == 234 && needed <= 4096) {
              count = needed; var infos = new RM_PROCESS_INFO[(int)count];
              rc = RmGetList(session, out needed, ref count, infos, out reboot);
              if (rc == 0) {
                for (int i=0; i<count; i++) {
                  var item = new Dictionary<string, object>();
                  item.Add("pid", infos[i].Process.dwProcessId);
                  item.Add("appName", infos[i].strAppName ?? "");
                  item.Add("serviceName", infos[i].strServiceShortName ?? "");
                  item.Add("restartable", infos[i].bRestartable);
                  processes.Add(item);
                }
                state = count > 0 ? "busy" : "clear"; error = "";
              } else error = "RmGetList=" + rc;
            } else if (rc == 234) { error = "RmGetList result exceeded safety cap"; }
            else if (rc == 0) { state = "clear"; error = ""; }
            else error = "RmGetList=" + rc;
          }
        }
      } catch (Exception ex) { error = ex.GetType().Name + ": " + ex.Message; }
      finally { if (started) { try { RmEndSession(session); } catch {} } }
      var row = new Dictionary<string, object>();
      row.Add("path", path); row.Add("state", state); row.Add("processes", processes); row.Add("error", error);
      output.Add(row);
    }
    return output.ToArray();
  }
}
'@
Add-Type -TypeDefinition $source -Language CSharp
$result = [CordCleanRestartManager]::Query([string[]]$paths)
ConvertTo-Json -InputObject $result -Depth 6 -Compress
`;
  }
});

// packages/utils/src/windows-native-fs.ts
import { createRequire } from "node:module";
function loadBinding() {
  if (binding !== void 0) return binding ?? void 0;
  if (process.platform !== "win32") {
    binding = null;
    return void 0;
  }
  const require2 = createRequire(import.meta.url);
  const candidates = [
    "../native/windows-fs/build/Release/cordclean_windows_fs.node",
    // workspace/source execution
    "./native/windows-fs/cordclean_windows_fs.node"
    // bundled Electron main process
  ];
  for (const candidate of candidates) {
    try {
      binding = require2(candidate);
      return binding;
    } catch {
    }
  }
  binding = null;
  return binding ?? void 0;
}
function windowsNativeFsStatus() {
  const native = loadBinding();
  if (!native) return { available: false, operation: "handle-verified-file-delete", error: process.platform === "win32" ? "native-addon-unavailable" : "unsupported-platform" };
  try {
    const capabilities = native.getCapabilities();
    if (!isCompatibleCapabilities(capabilities)) {
      return { available: false, operation: "handle-verified-file-delete", error: "native-addon-api-mismatch" };
    }
    capabilityCache = capabilities;
    return { available: true, operation: capabilities.operation, capabilities };
  } catch {
    return { available: false, operation: "handle-verified-file-delete", error: "native-addon-capability-query-failed" };
  }
}
function isCompatibleCapabilities(value) {
  return value.apiVersion === 1 && value.platform === "windows" && value.operation === "handle-verified-file-delete" && value.fileIdCheck === true && value.parentChainCheck === true && value.hardlinkPolicy === true && value.directoryDelete === false && value.uncPaths === false;
}
function windowsDeleteFileByHandle(target, expected) {
  const native = loadBinding();
  if (!native) return void 0;
  if (!capabilityCache) {
    try {
      const capabilities = native.getCapabilities();
      if (!isCompatibleCapabilities(capabilities)) return { status: "identity-unavailable", win32Error: 0 };
      capabilityCache = capabilities;
    } catch {
      return { status: "identity-unavailable", win32Error: 0 };
    }
  }
  if (!expected.volumeSerial || !expected.fileId) {
    return { status: "identity-unavailable", win32Error: 0 };
  }
  return native.deleteFileIfMatches(target, expected.size, expected.mtimeMs, expected.volumeSerial, expected.fileId);
}
function createWindowsFileSafetyProvider() {
  return Object.freeze({
    id: "windows-native",
    status: windowsNativeFsStatus,
    deleteFileIfIdentityMatches: windowsDeleteFileByHandle
  });
}
var binding, capabilityCache, WINDOWS_FILE_SAFETY_CONTRACT_VERSION;
var init_windows_native_fs = __esm({
  "packages/utils/src/windows-native-fs.ts"() {
    "use strict";
    WINDOWS_FILE_SAFETY_CONTRACT_VERSION = 1;
  }
});

// packages/utils/src/index.ts
var src_exports = {};
__export(src_exports, {
  Pool: () => Pool,
  WINDOWS_FILE_SAFETY_CONTRACT_VERSION: () => WINDOWS_FILE_SAFETY_CONTRACT_VERSION,
  abortError: () => abortError,
  appendLogEvent: () => appendLogEvent,
  canonicalizePath: () => canonicalizePath,
  clearDirectory: () => clearDirectory,
  clearWalkIndex: () => clearWalkIndex,
  compactSqlite: () => compactSqlite,
  configureLogFile: () => configureLogFile,
  createWalkIndex: () => createWalkIndex,
  createWindowsFileSafetyProvider: () => createWindowsFileSafetyProvider,
  deletePath: () => deletePath,
  depthOf: () => depthOf,
  describeDeleteError: () => describeDeleteError,
  driveOf: () => driveOf,
  ellipsis: () => ellipsis,
  ensureBackupDir: () => ensureBackupDir,
  errorCode: () => errorCode,
  errorMessage: () => errorMessage,
  exists: () => exists,
  findLinkAncestor: () => findLinkAncestor,
  flushLogDedupe: () => flushLogDedupe,
  flushLogFile: () => flushLogFile,
  folderSize: () => folderSize,
  formatLogEntry: () => formatLogEntry,
  hasParentSegment: () => hasParentSegment,
  hashFile: () => hashFile,
  inspectPath: () => inspectPath,
  isAbortError: () => isAbortError,
  isAbsolutePath: () => isAbsolutePath,
  isSubPath: () => isSubPath,
  isVirtualPath: () => isVirtualPath,
  logDirPath: () => logDirPath,
  logFilePath: () => logFilePath,
  logFileSize: () => logFileSize,
  mapLimit: () => mapLimit,
  measurePath: () => measurePath,
  moveFile: () => moveFile,
  normalizePath: () => normalizePath,
  onLogEvent: () => onLogEvent,
  parentPath: () => parentPath,
  parseRegSubKeys: () => parseRegSubKeys,
  parseRegValues: () => parseRegValues,
  parseRestartManagerResults: () => parseRestartManagerResults,
  pathKey: () => pathKey,
  powershell: () => powershell,
  queryRestartManagerFiles: () => queryRestartManagerFiles,
  readLogEntries: () => readLogEntries,
  readLogLines: () => readLogLines,
  redactLogText: () => redactLogText,
  reg: () => reg,
  regAddValue: () => regAddValue,
  regDeleteKey: () => regDeleteKey,
  regDeleteValue: () => regDeleteValue,
  regExport: () => regExport,
  regQuery: () => regQuery,
  removeEmptyDir: () => removeEmptyDir,
  runCommand: () => runCommand,
  safeLstat: () => safeLstat,
  safeStat: () => safeStat,
  sha256: () => sha256,
  sleep: () => sleep,
  sqliteAvailable: () => sqliteAvailable,
  toLongPath: () => toLongPath,
  touchWalkIndexEntry: () => touchWalkIndexEntry,
  walk: () => walk,
  walkIndexKey: () => walkIndexKey,
  walkIndexStats: () => walkIndexStats,
  windowsDeleteFileByHandle: () => windowsDeleteFileByHandle,
  windowsNativeFsStatus: () => windowsNativeFsStatus
});
var init_src = __esm({
  "packages/utils/src/index.ts"() {
    "use strict";
    init_paths();
    init_walk();
    init_walk_index();
    init_utils();
    init_fs_ops();
    init_sqlite();
    init_proc();
    init_hash();
    init_log_file();
    init_restart_manager();
    init_windows_native_fs();
  }
});

// packages/plugins/recycle/src/index.ts
var import_schemastery = __toESM(require_lib2(), 1);
import { promises as fs7 } from "node:fs";

// packages/shared/src/plugin-display.ts
var PLUGIN_LOCALE_FILE_MAX_BYTES = 64 * 1024;
var PLUGIN_DETAIL_FILE_MAX_BYTES = 256 * 1024;

// packages/shared/src/bundle-patch.ts
var MAX_CONFIG_BYTES = 64 * 1024;

// packages/shared/src/services.ts
function defineCleanerPlugin(options) {
  const plugin = {
    name: options.name,
    version: options.version ?? "1.0.0",
    description: options.description,
    tasks: options.tasks,
    ...options.contributes ? { contributes: options.contributes } : {},
    Config: options.Config,
    inject: options.inject ?? ["cleaner"],
    apply(ctx, config) {
      return options.setup(ctx, config);
    }
  };
  return plugin;
}

// packages/shared/src/project-baseline.generated.json
var project_baseline_generated_default = {
  schemaVersion: 1,
  asOf: "v0.36.2.6",
  version: "0.36.2.6",
  generatedBy: "pnpm facts",
  source: "docs/project-facts.json",
  facts: {
    plugins: 13,
    defaultEnabledPlugins: 9,
    activePlugins: 9,
    tasks: 41,
    rpcMethods: 84,
    ruleCategories: 40,
    rules: 448,
    testFiles: 168,
    testCases: 1339
  },
  promptContracts: {
    aiAdvisor: 5,
    workshopContextSchema: 6
  },
  capabilities: {
    pluginApiVersion: 2,
    ruleSchemaVersion: 2,
    nativeRuntime: "os-sandbox-external",
    runtimeGuard: {
      scope: "legacy-worker",
      enforced: [
        "fs",
        "network",
        "subprocess"
      ],
      osSandbox: false
    },
    nativeWorker: {
      transport: "os-sandbox",
      fallbackTransport: "worker_threads",
      externalKinds: [
        "cleaner",
        "widget",
        "active"
      ],
      inProcessKinds: [
        "desktop",
        "integration"
      ],
      builtinInProcess: false,
      rpcFacade: true,
      hostSoleDeleter: true,
      osSandbox: {
        production: true,
        scope: "external-v2",
        enforced: [
          "write-delete-acl",
          "low-integrity",
          "file-delete-child-deny",
          "job-object",
          "kill-on-close",
          "process-memory-limit",
          "suspended-create-before-job-assign"
        ],
        notEnforced: [
          "read",
          "network",
          "node-child-process"
        ],
        defaultMode: "auto",
        requiredMode: "required",
        disableMode: "off"
      }
    },
    staticContract: {
      coversAllServerScripts: true,
      isSandbox: false
    },
    testkit: {
      command: "pnpm plugin:test",
      executesPluginCode: false,
      installsDependencies: false,
      isSandbox: false
    },
    incrementalWalkIndex: {
      scope: "rule-pack",
      persistent: false,
      maxDirectories: 4096
    },
    shellSelfHosted: true,
    clientNavMetadata: true,
    signatureMarket: false
  }
};

// packages/shared/src/project-baseline.ts
var parsed = project_baseline_generated_default;
var PROJECT_BASELINE = Object.freeze(parsed);
var PROJECT_BASELINE_AS_OF = PROJECT_BASELINE.asOf;

// packages/shared/src/ai-limits.ts
var AI_INTERFACE_LIMITS = {
  maxInputTokens: { min: 131072, default: 262144, max: 4194304 },
  maxTokens: { min: 131072, default: 131072, max: 1048576 },
  timeoutMs: { min: 1e4, default: 3e5, workshopDefault: 6e5, max: 18e5 },
  retries: { min: 0, default: 2, max: 10 },
  temperature: { min: -1, default: -1, max: 2 },
  /** 未知模型（/models 未声明且不在内置目录）的保守回退能力（对齐 V4.1 Flash）。 */
  modelFallback: { contextWindow: 1048576, maxOutputTokens: 393216 },
  streamMaxBytes: { min: 16 * 1024 * 1024, max: 256 * 1024 * 1024, perToken: 256, base: 1024 * 1024 },
  jsonMaxBytes: { min: 4 * 1024 * 1024, max: 64 * 1024 * 1024, perToken: 16, base: 1024 * 1024 }
};

// packages/shared/src/index.ts
var UNITS = ["B", "KB", "MB", "GB", "TB"];
function formatBytes(bytes, digits = 1) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const fixed = unit === 0 ? String(Math.round(value)) : value.toFixed(digits);
  return `${Number(fixed)} ${UNITS[unit]}`;
}
function formatTime(timestamp) {
  const d = new Date(timestamp);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function basename(path2) {
  const normalized = path2.replace(/[\\/]+$/, "");
  const index = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  return index >= 0 ? normalized.slice(index + 1) : normalized;
}

// packages/plugins/recycle/src/index.ts
init_src();

// packages/plugins/recycle/src/pairing.ts
import { promises as fs6 } from "node:fs";
init_src();

// packages/plugins/recycle/src/recycle-info.ts
init_src();
var FILETIME_EPOCH_DIFF_MS = 116444736e5;
function filetimeToUnix(filetime) {
  if (filetime <= 0n) return 0;
  return Number(filetime / 10000n) - FILETIME_EPOCH_DIFF_MS;
}
function decodeOriginal(buffer2, offset, declaredLength) {
  if (offset >= buffer2.length) return "";
  const available = Math.floor((buffer2.length - offset) / 2);
  if (available <= 0) return "";
  const chars = declaredLength > 0 && declaredLength <= available ? declaredLength : available;
  const raw = buffer2.toString("utf16le", offset, offset + chars * 2);
  const end = raw.indexOf("\0");
  return (end >= 0 ? raw.slice(0, end) : raw).trimEnd();
}
function isPlausibleOriginal(value) {
  if (!value) return false;
  return isAbsolutePath(value) && !/[\u0000-\u001f]/.test(value);
}
function parseRecycleInfo(buffer2) {
  if (!buffer2 || buffer2.length < 28) return null;
  const version2 = Number(buffer2.readBigUInt64LE(0));
  if (!Number.isSafeInteger(version2) || version2 < 0) return null;
  const rawSize = Number(buffer2.readBigUInt64LE(8));
  const size = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 0;
  const deletedAt = filetimeToUnix(buffer2.readBigUInt64LE(16));
  const primary = decodeOriginal(buffer2, 28, buffer2.readUInt32LE(24));
  if (isPlausibleOriginal(primary)) return { version: version2, size, deletedAt, original: primary };
  if (buffer2.length >= 36) {
    const shifted = decodeOriginal(buffer2, 36, buffer2.readUInt32LE(32));
    if (isPlausibleOriginal(shifted)) {
      const directorySize = Number(buffer2.readBigUInt64LE(24));
      const realSize = size || (Number.isFinite(directorySize) && directorySize > 0 ? directorySize : 0);
      return { version: version2, size: realSize, deletedAt, original: shifted };
    }
  }
  return { version: version2, size, deletedAt, original: "" };
}

// packages/plugins/recycle/src/pairing.ts
var SID_DIR = /^S-1-5(?:-\d+)+$/i;
var READ_CONCURRENCY = 8;
var MAX_DIRECTORY_ENTRIES = 5e4;
function isRecycleInfoName(name2) {
  return /^\$I/i.test(name2);
}
function isRecycleDataName(name2) {
  return /^\$R/i.test(name2);
}
function dataNameOf(infoName) {
  return `$R${infoName.slice(2)}`;
}
function infoNameOf(dataName) {
  return `$I${dataName.slice(2)}`;
}
function isSidDirectoryName(name2) {
  return SID_DIR.test(name2);
}
function analyzeRecycleNames(names) {
  const infoNames = [];
  const dataNames = [];
  const ignoredNames = [];
  for (const raw of names) {
    const name2 = raw ?? "";
    if (isRecycleInfoName(name2)) infoNames.push(name2);
    else if (isRecycleDataName(name2)) dataNames.push(name2);
    else ignoredNames.push(name2);
  }
  const dataBySuffix = /* @__PURE__ */ new Map();
  for (const dataName of dataNames) dataBySuffix.set(dataName.slice(2).toUpperCase(), dataName);
  const pairs = [];
  const orphanInfoNames = [];
  const matchedData = /* @__PURE__ */ new Set();
  for (const infoName of infoNames) {
    const dataName = dataBySuffix.get(infoName.slice(2).toUpperCase());
    if (dataName === void 0) {
      orphanInfoNames.push(infoName);
      continue;
    }
    matchedData.add(dataName);
    pairs.push({ infoName, dataName });
  }
  const orphanDataNames = dataNames.filter((dataName) => !matchedData.has(dataName));
  return { pairs, orphanInfoNames, orphanDataNames, ignoredNames };
}
async function readInfoMetadata(ctx, infoPath, failureMessage) {
  try {
    return parseRecycleInfo(await fs6.readFile(toLongPath(infoPath)));
  } catch (error) {
    ctx.addError?.({ path: infoPath, message: failureMessage(errorMessage(error)), code: errorCode(error) });
    return null;
  }
}
async function measureDataSize(dataPath, dataStat, recordedSize, ctx) {
  if (dataStat.isDirectory()) {
    const measured = await folderSize(dataPath, {
      signal: ctx.signal,
      maxEntries: MAX_DIRECTORY_ENTRIES,
      onError: (target, error) => {
        const message = `\u7EDF\u8BA1\u56DE\u6536\u7AD9\u6570\u636E\u76EE\u5F55\u65F6\u65E0\u6CD5\u5B8C\u6574\u8BFB\u53D6\uFF1A${errorMessage(error)}`;
        ctx.logger?.debug("\u7EDF\u8BA1\u76EE\u5F55\u5927\u5C0F\u65F6\u8DF3\u8FC7 %s\uFF1A%s", target, errorMessage(error));
        ctx.addError?.({ path: target, message, code: errorCode(error) });
      },
      onSkip: (target, reason) => {
        if (reason === "link") ctx.markExcluded?.(target, "\u56DE\u6536\u7AD9\u6570\u636E\u76EE\u5F55\u4E2D\u7684\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\u4E0D\u8DDF\u968F\u7EDF\u8BA1");
        else ctx.addError?.({ path: target, message: reason === "max-depth" ? "\u56DE\u6536\u7AD9\u6570\u636E\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6DF1\u5EA6\u4E0A\u9650" : "\u56DE\u6536\u7AD9\u6570\u636E\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6761\u76EE\u4E0A\u9650" });
      }
    });
    return measured.bytes;
  }
  return recordedSize > 0 ? recordedSize : dataStat.size;
}
function emptySidScan(total = 0, truncated = false) {
  return { pairs: [], orphanInfos: [], orphanDatas: [], ignored: 0, total, truncated };
}
async function analyzeRecycleSidDirectory(sidDir, drive, sid, names, options = {}) {
  const pairing = analyzeRecycleNames(names);
  const total = pairing.pairs.length + pairing.orphanInfoNames.length + pairing.orphanDataNames.length;
  let pairsToRead = pairing.pairs;
  let orphanInfosToRead = pairing.orphanInfoNames;
  let orphanDatasToRead = pairing.orphanDataNames;
  let truncated = false;
  if (typeof options.limit === "number" && total > options.limit) {
    truncated = true;
    const limit = Math.max(0, Math.trunc(options.limit));
    pairsToRead = pairing.pairs.slice(0, limit);
    const afterPairs = limit - pairsToRead.length;
    orphanInfosToRead = pairing.orphanInfoNames.slice(0, afterPairs);
    const afterInfos = afterPairs - orphanInfosToRead.length;
    orphanDatasToRead = pairing.orphanDataNames.slice(0, afterInfos);
  }
  const pairResults = await mapLimit(pairsToRead, READ_CONCURRENCY, async (pair) => {
    const infoPath = `${sidDir}\\${pair.infoName}`;
    const dataPath = `${sidDir}\\${pair.dataName}`;
    const info = await readInfoMetadata(
      options,
      infoPath,
      (detail) => `\u8BFB\u53D6 $I \u5143\u6570\u636E\u5931\u8D25\uFF0C\u5C06\u4F7F\u7528\u6587\u4EF6\u5B9E\u9645\u5927\u5C0F\uFF1A${detail}`
    );
    const dataStat = await safeLstat(dataPath);
    const broken = info === null || !info.original;
    if (!dataStat) {
      return {
        orphanInfo: {
          infoPath,
          original: info?.original ?? "",
          deletedAt: info?.deletedAt ?? 0,
          broken,
          drive,
          sid
        }
      };
    }
    const size = await measureDataSize(dataPath, dataStat, info?.size ?? 0, options);
    return {
      pair: {
        infoPath,
        dataPath,
        size,
        original: info?.original || dataPath,
        deletedAt: info?.deletedAt ?? 0,
        broken,
        drive,
        sid
      }
    };
  });
  const orphanInfoResults = await mapLimit(orphanInfosToRead, READ_CONCURRENCY, async (infoName) => {
    const infoPath = `${sidDir}\\${infoName}`;
    const info = await readInfoMetadata(
      options,
      infoPath,
      (detail) => `\u8BFB\u53D6\u5B64\u7ACB $I \u5143\u6570\u636E\u5931\u8D25\uFF0C\u539F\u59CB\u8DEF\u5F84\u4E0E\u5220\u9664\u65F6\u95F4\u672A\u77E5\uFF1A${detail}`
    );
    return {
      infoPath,
      original: info?.original ?? "",
      deletedAt: info?.deletedAt ?? 0,
      broken: info === null || !info.original,
      drive,
      sid
    };
  });
  const orphanDataResults = await mapLimit(orphanDatasToRead, READ_CONCURRENCY, async (dataName) => {
    const dataPath = `${sidDir}\\${dataName}`;
    const dataStat = await safeLstat(dataPath);
    if (!dataStat) return void 0;
    const size = await measureDataSize(dataPath, dataStat, 0, options);
    return {
      dataPath,
      size,
      isDirectory: dataStat.isDirectory(),
      drive,
      sid
    };
  });
  const scan = emptySidScan(total, truncated);
  scan.ignored = pairing.ignoredNames.length;
  for (const result of pairResults) {
    if (result.pair) scan.pairs.push(result.pair);
    if (result.orphanInfo) scan.orphanInfos.push(result.orphanInfo);
  }
  scan.orphanInfos.push(...orphanInfoResults);
  for (const result of orphanDataResults) if (result) scan.orphanDatas.push(result);
  return scan;
}
function locateRecycleEntry(target) {
  const path2 = normalizePath(target);
  const drive = driveOf(path2);
  if (!drive) return void 0;
  if (!isSubPath(`${drive}\\$Recycle.Bin`, path2)) return void 0;
  const name2 = basename(path2);
  const isInfo = isRecycleInfoName(name2);
  const isData = isRecycleDataName(name2);
  if (!isInfo && !isData) return void 0;
  const parent = parentPath(path2);
  if (!isSidDirectoryName(basename(parent))) return void 0;
  return {
    path: path2,
    name: name2,
    parent,
    drive,
    role: isInfo ? "info" : "data",
    pairPath: `${parent}\\${isInfo ? dataNameOf(name2) : infoNameOf(name2)}`
  };
}
function recyclePairToDraft(record) {
  if (record.broken) {
    return {
      path: record.dataPath,
      title: `\u914D\u5BF9\u5F02\u5E38\uFF08$I \u635F\u574F\uFF09\uFF1A${basename(record.dataPath)}`,
      kind: "file",
      size: record.size,
      risk: "caution",
      defaultSelected: false,
      irreversible: true,
      meta: {
        original: record.original,
        deletedAt: record.deletedAt || null,
        drive: record.drive,
        sid: record.sid,
        broken: true
      },
      note: "\u56DE\u6536\u7AD9\u914D\u5BF9\u5F02\u5E38\uFF1A$I \u5143\u6570\u636E\u635F\u574F/\u65E0\u6CD5\u89E3\u6790\uFF0C\u539F\u59CB\u8DEF\u5F84\u4E0D\u53EF\u7528\uFF08\u5220\u9664\u65F6\u95F4\u53EF\u80FD\u4E0D\u53EF\u9760\uFF09\uFF0C\u6E05\u7406\u4F1A\u5220\u9664\u8BE5 $R \u6570\u636E\u6587\u4EF6\u53CA\u5176 $I \u5143\u6570\u636E"
    };
  }
  return {
    path: record.dataPath,
    title: record.original,
    kind: "file",
    size: record.size,
    risk: "caution",
    defaultSelected: false,
    irreversible: true,
    meta: {
      original: record.original,
      deletedAt: record.deletedAt || null,
      drive: record.drive,
      sid: record.sid,
      broken: false
    },
    note: record.deletedAt ? `\u6E05\u7A7A\u56DE\u6536\u7AD9\u4E0D\u53EF\u6062\u590D \xB7 \u539F\u5220\u9664\u65F6\u95F4\uFF1A${formatTime(record.deletedAt)}` : "\u6E05\u7A7A\u56DE\u6536\u7AD9\u4E0D\u53EF\u6062\u590D\uFF08$I \u5143\u6570\u636E\u635F\u574F\uFF0C\u5220\u9664\u65F6\u95F4\u672A\u77E5\uFF09"
  };
}
function isOrphanInfo(record) {
  return "infoPath" in record;
}
function recycleOrphanToDraft(record) {
  if (isOrphanInfo(record)) {
    return {
      path: record.infoPath,
      title: record.original ? `\u5B64\u7ACB\u5143\u6570\u636E\uFF1A${record.original}` : `\u5B64\u7ACB\u5143\u6570\u636E\uFF1A${basename(record.infoPath)}\uFF08$I \u635F\u574F\uFF09`,
      kind: "file",
      size: 0,
      risk: "caution",
      defaultSelected: false,
      irreversible: true,
      meta: {
        original: record.original || record.infoPath,
        deletedAt: record.deletedAt || null,
        drive: record.drive,
        sid: record.sid,
        orphan: "info",
        broken: record.broken
      },
      note: record.broken ? "\u56DE\u6536\u7AD9\u914D\u5BF9\u5F02\u5E38\uFF1A\u53EA\u6709 $I \u5143\u6570\u636E\u4E14\u5DF2\u635F\u574F\uFF08\u6CA1\u6709\u5BF9\u5E94\u7684 $R \u6570\u636E\u6587\u4EF6\uFF09\uFF0C\u53EF\u5B89\u5168\u5220\u9664" : "\u56DE\u6536\u7AD9\u914D\u5BF9\u5F02\u5E38\uFF1A\u53EA\u6709 $I \u5143\u6570\u636E\u3001\u6CA1\u6709\u5BF9\u5E94\u7684 $R \u6570\u636E\u6587\u4EF6\uFF08\u591A\u4E3A\u4E0A\u6B21\u6E05\u7406\u4E2D\u65AD\u6B8B\u7559\uFF09\uFF0C\u53EF\u5B89\u5168\u5220\u9664"
    };
  }
  return {
    path: record.dataPath,
    title: `\u5B64\u7ACB\u6570\u636E\uFF1A${basename(record.dataPath)}`,
    kind: record.isDirectory ? "directory" : "file",
    size: record.size,
    risk: "caution",
    defaultSelected: false,
    irreversible: true,
    meta: {
      original: record.dataPath,
      deletedAt: null,
      drive: record.drive,
      sid: record.sid,
      orphan: "data",
      broken: false
    },
    note: "\u56DE\u6536\u7AD9\u914D\u5BF9\u5F02\u5E38\uFF1A\u53EA\u6709 $R \u6570\u636E\u6587\u4EF6\u3001\u6CA1\u6709\u5BF9\u5E94\u7684 $I \u5143\u6570\u636E\uFF0C\u65E0\u6CD5\u8FD8\u539F\u539F\u59CB\u8DEF\u5F84\uFF08\u5B64\u7ACB\u6B8B\u7559\uFF09\uFF0C\u53EF\u5B89\u5168\u5220\u9664"
  };
}
function summarizeRecycleByDrive(items, drives = []) {
  const stats = /* @__PURE__ */ new Map();
  const ensure = (drive) => {
    const key = (drive || "?").toUpperCase();
    let stat2 = stats.get(key);
    if (!stat2) {
      stat2 = { drive: key, items: 0, bytes: 0, pairs: 0, orphans: 0, orphanBytes: 0 };
      stats.set(key, stat2);
    }
    return stat2;
  };
  for (const drive of drives) ensure(drive);
  for (const item of items) {
    const stat2 = ensure(item.drive);
    const size = Math.max(0, Number(item.size) || 0);
    stat2.items++;
    stat2.bytes += size;
    if (item.orphan) {
      stat2.orphans++;
      stat2.orphanBytes += size;
    } else {
      stat2.pairs++;
    }
  }
  return [...stats.values()].sort((left, right) => left.drive.localeCompare(right.drive));
}
function formatRecycleDriveStats(stats) {
  if (!stats.length) return "\u65E0";
  return stats.map((stat2) => {
    const orphan = stat2.orphans > 0 ? `\uFF08\u5176\u4E2D\u5B64\u7ACB\u6B8B\u7559 ${stat2.orphans} \u9879 / ${formatBytes(stat2.orphanBytes)}\uFF09` : "";
    return `${stat2.drive} ${stat2.items} \u9879 / ${formatBytes(stat2.bytes)}${orphan}`;
  }).join("\uFF1B");
}

// packages/plugins/recycle/src/index.ts
var Config = import_schemastery.default.object({
  includeOtherUsers: import_schemastery.default.boolean().default(false).description("\u540C\u65F6\u626B\u63CF\u5176\u5B83\u7528\u6237\u8D26\u6237\u7684\u56DE\u6536\u7AD9\uFF08\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF0C\u5426\u5219\u8FD9\u4E9B\u76EE\u5F55\u4F1A\u88AB\u81EA\u52A8\u8DF3\u8FC7\uFF09")
});
var MAX_ITEMS = 2e4;
var currentSidCache;
async function resolveCurrentSid() {
  if (!currentSidCache) {
    currentSidCache = (async () => {
      const result = await Promise.resolve().then(() => (init_src(), src_exports)).then(
        ({ runCommand: runCommand2 }) => runCommand2("whoami.exe", ["/user", "/fo", "csv", "/nh"], { timeout: 5e3 })
      );
      if (!result.ok) return void 0;
      const match = /S-1-5-\d+(?:-\d+)+/i.exec(result.stdout);
      return match ? match[0].toUpperCase() : void 0;
    })();
  }
  const sid = await currentSidCache;
  if (!sid) currentSidCache = void 0;
  return sid;
}
async function unlinkQuietly(target, cleanCtx) {
  if (!cleanCtx.deleteInternal) {
    cleanCtx.logger.warn("\u5185\u6838\u672A\u63D0\u4F9B\u7EDF\u4E00\u5220\u9664\u5165\u53E3\uFF0C\u914D\u5BF9\u6587\u4EF6\u65E0\u6CD5\u6E05\u7406\uFF1A%s", target);
    return;
  }
  const result = await cleanCtx.deleteInternal(target, "recycle-bin");
  if (!result.ok) {
    cleanCtx.logger.warn("\u5220\u9664\u914D\u5BF9\u6587\u4EF6\u5931\u8D25\uFF1A%s\uFF08%s\uFF09", target, result.error ?? "\u672A\u77E5\u9519\u8BEF");
  }
}
function orphanMarkerOf(item) {
  const value = item.meta?.orphan;
  return value === "info" || value === "data" ? value : void 0;
}
function failResult(item, error) {
  return { itemId: item.id, path: item.path, ok: false, bytes: 0, error };
}
async function cleanRecycleItems(items, cleanCtx) {
  const results = [];
  for (const item of items) {
    if (cleanCtx.signal.aborted) {
      results.push({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: "\u6E05\u7406\u5DF2\u53D6\u6D88" });
      continue;
    }
    const entry = locateRecycleEntry(item.path);
    if (!entry) {
      results.push(failResult(item, "\u4E0D\u662F\u56DE\u6536\u7AD9\u76EE\u5F55\u5185\u7684 $I/$R \u7EF4\u62A4\u6587\u4EF6\uFF0C\u5DF2\u8DF3\u8FC7"));
      continue;
    }
    const orphan = orphanMarkerOf(item);
    if (entry.role === "info" && orphan !== "info") {
      results.push(failResult(item, "\u5B64\u7ACB $I \u5143\u6570\u636E\u9879\u7F3A\u5C11\u626B\u63CF\u6807\u8BB0\uFF08meta.orphan=info\uFF09\uFF0C\u5DF2\u8DF3\u8FC7"));
      continue;
    }
    if (entry.role === "data" && orphan === "info") {
      results.push(failResult(item, "\u626B\u63CF\u6807\u8BB0\u4E0E\u76EE\u6807\u7C7B\u578B\u4E0D\u4E00\u81F4\uFF08meta.orphan=info \u4F46\u76EE\u6807\u662F $R\uFF09\uFF0C\u5DF2\u8DF3\u8FC7"));
      continue;
    }
    const policy = cleanCtx.pathPolicy.check(entry.path);
    if (!policy.allowed) {
      results.push(failResult(item, `\u8DEF\u5F84\u88AB\u5B89\u5168\u7B56\u7565\u62D2\u7EDD\uFF08${policy.reason ?? "unknown"}\uFF09`));
      continue;
    }
    if (cleanCtx.dryRun) {
      results.push({ itemId: item.id, path: item.path, ok: true, bytes: item.size });
      continue;
    }
    try {
      if (entry.role === "info") {
        const pairedData = await safeLstat(entry.pairPath);
        if (pairedData) {
          results.push(failResult(item, "\u914D\u5BF9\u7684 $R \u6570\u636E\u6587\u4EF6\u5DF2\u51FA\u73B0\uFF0C\u4E3A\u907F\u514D\u6253\u6563\u6B63\u5E38\u914D\u5BF9\uFF0C\u5DF2\u8DF3\u8FC7\u5B64\u7ACB\u5143\u6570\u636E\u6E05\u7406"));
          continue;
        }
        if (!cleanCtx.deleteInternal) throw new Error("\u5185\u6838\u672A\u63D0\u4F9B\u7EDF\u4E00\u5220\u9664\u5165\u53E3");
        const removed2 = await cleanCtx.deleteInternal(entry.path, "recycle-bin");
        if (!removed2.ok) {
          results.push(failResult(item, `\u5220\u9664\u5B64\u7ACB $I \u5143\u6570\u636E\u5931\u8D25\uFF1A${removed2.error ?? "\u672A\u77E5\u9519\u8BEF"}`));
          continue;
        }
        results.push({ itemId: item.id, path: item.path, ok: true, bytes: removed2.bytes });
        continue;
      }
      const pairedInfo = await safeLstat(entry.pairPath);
      if (orphan === "data" && pairedInfo) {
        results.push(failResult(item, "\u914D\u5BF9\u7684 $I \u5143\u6570\u636E\u5DF2\u51FA\u73B0\uFF0C\u4E3A\u907F\u514D\u5220\u9664\u65B0\u5F62\u6210\u7684\u6B63\u5E38\u56DE\u6536\u7AD9\u9879\u76EE\uFF0C\u5DF2\u8DF3\u8FC7\u5B64\u7ACB $R \u6E05\u7406"));
        continue;
      }
      if (orphan !== "data" && (!pairedInfo || !pairedInfo.isFile() || pairedInfo.isSymbolicLink?.())) {
        results.push(failResult(item, "\u626B\u63CF\u65F6\u5B58\u5728\u7684 $I \u914D\u5BF9\u5143\u6570\u636E\u5DF2\u6D88\u5931\u6216\u7C7B\u578B\u5F02\u5E38\uFF0C\u8BF7\u91CD\u65B0\u626B\u63CF\u540E\u518D\u6E05\u7406"));
        continue;
      }
      const stat2 = await safeLstat(entry.path);
      if (!stat2) {
        if (pairedInfo && pairedInfo.isFile() && !pairedInfo.isSymbolicLink?.()) {
          await unlinkQuietly(entry.pairPath, cleanCtx);
        }
        results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 });
        continue;
      }
      if (stat2.isSymbolicLink?.() || !stat2.isFile() && !stat2.isDirectory()) {
        results.push(failResult(item, "$R \u6570\u636E\u76EE\u6807\u4E0D\u662F\u666E\u901A\u6587\u4EF6\u6216\u76EE\u5F55\uFF08\u53EF\u80FD\u662F\u7B26\u53F7\u94FE\u63A5/\u7279\u6B8A\u6587\u4EF6\uFF09\uFF0C\u5DF2\u8DF3\u8FC7"));
        continue;
      }
      if (!cleanCtx.deleteInternal) throw new Error("\u5185\u6838\u672A\u63D0\u4F9B\u7EDF\u4E00\u5220\u9664\u5165\u53E3");
      const removed = await cleanCtx.deleteInternal(item.path, "recycle-bin");
      if (!removed.ok) {
        const action = orphan === "data" ? "\u5220\u9664\u5B64\u7ACB $R \u6570\u636E" : "\u5220\u9664 $R \u6570\u636E";
        results.push(failResult(item, `${action}\u5931\u8D25\uFF1A${removed.error ?? "\u672A\u77E5\u9519\u8BEF"}`));
        continue;
      }
      await unlinkQuietly(entry.pairPath, cleanCtx);
      results.push({ itemId: item.id, path: item.path, ok: true, bytes: removed.bytes });
    } catch (error) {
      results.push({
        itemId: item.id,
        path: item.path,
        ok: false,
        bytes: 0,
        error: `\u5220\u9664\u5931\u8D25\uFF1A${describeDeleteError(error)}\uFF08\u6587\u4EF6\u53EF\u80FD\u6B63\u88AB\u5360\u7528\uFF0C\u6216\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF09`
      });
    }
  }
  return results;
}
var index_default = defineCleanerPlugin({
  name: "recycle",
  version: "1.2.0",
  description: "\u89E3\u6790\u5404\u78C1\u76D8\u56DE\u6536\u7AD9\uFF08$Recycle.Bin\uFF09\u4E2D\u7684 $I/$R \u6587\u4EF6\u5BF9\uFF0C\u8FD8\u539F\u539F\u59CB\u8DEF\u5F84\u540E\u6E05\u7406\uFF0C\u5E76\u68C0\u6D4B\u5B64\u7ACB\u6B8B\u7559",
  inject: ["cleaner", "pathPolicy", "system"],
  Config,
  setup(ctx, config) {
    const env = ctx.system.env;
    const bins = () => env.drives.map((drive) => ({ drive, bin: `${drive}\\$Recycle.Bin` }));
    ctx.effect(() => {
      const disposers = bins().map((entry) => ctx.pathPolicy.addRoot(entry.bin, "recycle"));
      return () => disposers.forEach((dispose) => dispose());
    });
    ctx.effect(
      () => ctx.cleaner.define({
        id: "recycle",
        name: "\u56DE\u6536\u7AD9",
        description: "\u6E05\u7A7A\u5404\u78C1\u76D8\u56DE\u6536\u7AD9\u4E2D\u7B49\u5F85\u5220\u9664\u7684\u6587\u4EF6\uFF0C\u5E76\u68C0\u6D4B $I/$R \u914D\u5BF9\u5F02\u5E38\uFF08\u5B64\u7ACB\u5143\u6570\u636E/\u5B64\u7ACB\u6570\u636E\uFF09",
        category: "system",
        risk: "risky",
        icon: "trash",
        requiresAdmin: false,
        defaultSelected: false,
        estimatedMs: 1500,
        targets: bins().map((entry) => entry.bin),
        tips: [
          "\u56DE\u6536\u7AD9\u4E2D\u7684\u6587\u4EF6\u5220\u9664\u540E\u65E0\u6CD5\u6062\u590D\uFF1A\u672C\u4EFB\u52A1\u9ED8\u8BA4\u4E0D\u52FE\u9009\uFF0C\u4E14\u4E0D\u4F1A\u88AB\u300C\u5168\u9009\u5B89\u5168\u4EFB\u52A1/\u4E00\u952E\u63A8\u8350\u300D\u5E26\u5165\uFF0C\u9700\u8981\u9010\u9879\u786E\u8BA4\u540E\u624D\u80FD\u6E05\u7406",
          "\u56DE\u6536\u7AD9\u5C5E\u4E8E\u4E0D\u53EF\u9006\u6E05\u7406\u9879\uFF1A\u626B\u63CF\u53EA\u62A5\u544A\u5360\u7528\u5927\u5C0F\uFF0C\u5EFA\u8BAE\u5148\u6253\u5F00\u56DE\u6536\u7AD9\u786E\u8BA4\u6CA1\u6709\u8981\u6062\u590D\u7684\u6587\u4EF6",
          "\u9ED8\u8BA4\u53EA\u626B\u63CF\u5F53\u524D\u8D26\u6237\u7684\u56DE\u6536\u7AD9\uFF1B\u5176\u5B83\u8D26\u6237\u7684\u56DE\u6536\u7AD9\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF08\u53EF\u5728\u63D2\u4EF6\u914D\u7F6E\u4E2D\u5F00\u542F includeOtherUsers\uFF09",
          "\u300C\u56DE\u6536\u7AD9\u914D\u5BF9\u5F02\u5E38\u300D\uFF08\u5B64\u7ACB $I \u5143\u6570\u636E / \u5B64\u7ACB $R \u6570\u636E / $I \u635F\u574F\uFF09\u540C\u6837\u9ED8\u8BA4\u4E0D\u52FE\u9009\uFF1B\u626B\u63CF\u65E5\u5FD7\u4F1A\u6309\u76D8\u7ED9\u51FA\u53EF\u6E05\u7406\u9879\u6570\u4E0E\u4F53\u79EF"
        ],
        async scan(scan) {
          const sid = await resolveCurrentSid();
          let emitted = 0;
          let truncatedNotified = false;
          const statItems = [];
          const scannedDrives = [];
          const finish = () => {
            if (!scannedDrives.length) {
              scan.logger.debug("\u56DE\u6536\u7AD9\u6309\u76D8\u7EDF\u8BA1\uFF1A\u672A\u627E\u5230\u53EF\u8BFB\u53D6\u7684 $Recycle.Bin \u76EE\u5F55");
              return;
            }
            scan.logger.info(
              "\u56DE\u6536\u7AD9\u6309\u76D8\u7EDF\u8BA1\uFF08\u53EF\u6E05\u7406\u9879\u6570/\u4F53\u79EF\uFF09\uFF1A%s",
              formatRecycleDriveStats(summarizeRecycleByDrive(statItems, scannedDrives))
            );
          };
          const notifyTruncated = (bin) => {
            if (truncatedNotified) return;
            truncatedNotified = true;
            scan.addError({ path: bin, message: `\u56DE\u6536\u7AD9\u9879\u76EE\u8D85\u8FC7 ${MAX_ITEMS} \u9879\uFF0C\u672C\u6B21\u4EC5\u4E0A\u62A5\u524D ${MAX_ITEMS} \u9879` });
          };
          for (const { drive, bin } of bins()) {
            scan.throwIfAborted();
            let binStat;
            try {
              binStat = await fs7.lstat(toLongPath(bin));
            } catch (error) {
              const code = errorCode(error);
              if (code === "ENOENT" || code === "ENOTDIR") {
                scan.reportRoot(bin, "unsupported", "\u8BE5\u78C1\u76D8\u6CA1\u6709\u53EF\u679A\u4E3E\u7684\u56DE\u6536\u7AD9\u76EE\u5F55");
              } else {
                const message = `\u65E0\u6CD5\u68C0\u67E5\u56DE\u6536\u7AD9\u76EE\u5F55\uFF1A${errorMessage(error)}`;
                scan.reportRoot(bin, "inaccessible", message);
                scan.markIncomplete(message, bin);
                scan.addError({ path: bin, message, code });
              }
              continue;
            }
            if (binStat.isSymbolicLink()) {
              scan.reportRoot(bin, "excluded", "\u56DE\u6536\u7AD9\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
              scan.markExcluded(bin, "\u56DE\u6536\u7AD9\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
              continue;
            }
            if (!binStat.isDirectory()) {
              scan.reportRoot(bin, "unsupported", "\u56DE\u6536\u7AD9\u6839\u76EE\u6807\u4E0D\u662F\u76EE\u5F55");
              continue;
            }
            let rootIncomplete = false;
            scan.reportRoot(bin, "incomplete", "\u56DE\u6536\u7AD9\u5377\u626B\u63CF\u8FDB\u884C\u4E2D", "progress");
            let children;
            try {
              children = await fs7.readdir(toLongPath(bin), { withFileTypes: true });
            } catch (error) {
              const message = `\u65E0\u6CD5\u8BFB\u53D6\u56DE\u6536\u7AD9\u76EE\u5F55\uFF1A${errorMessage(error)}`;
              scan.reportRoot(bin, "inaccessible", message);
              scan.markIncomplete(message, bin);
              scan.addError({ path: bin, message, code: errorCode(error) });
              continue;
            }
            scannedDrives.push(drive);
            if (!config.includeOtherUsers && !sid) {
              rootIncomplete = true;
              const message = "\u65E0\u6CD5\u89E3\u6790\u5F53\u524D\u7528\u6237 SID\uFF0C\u4E0D\u80FD\u5B89\u5168\u533A\u5206\u5F53\u524D\u7528\u6237\u4E0E\u5176\u4ED6\u7528\u6237\u7684\u56DE\u6536\u7AD9\u76EE\u5F55\uFF1B\u672C\u5377 SID \u5B50\u76EE\u5F55\u672A\u626B\u63CF";
              scan.markIncomplete(message, bin);
              for (const child of children) {
                if (child.isDirectory() && !child.isSymbolicLink() && isSidDirectoryName(child.name)) scan.markExcluded(`${bin}\\${child.name}`, "\u5F53\u524D\u7528\u6237 SID \u65E0\u6CD5\u786E\u8BA4\uFF0C\u4FDD\u5B88\u8DF3\u8FC7");
              }
              scan.reportRoot(bin, "incomplete", message);
              continue;
            }
            for (const child of children) {
              scan.throwIfAborted();
              if (!child.isDirectory() || child.isSymbolicLink() || !isSidDirectoryName(child.name)) {
                scan.markExcluded(`${bin}\\${child.name}`, child.isSymbolicLink() ? "\u56DE\u6536\u7AD9\u6839\u76EE\u5F55\u4E2D\u7684\u7B26\u53F7\u94FE\u63A5\u4E0D\u8DDF\u968F\u626B\u63CF" : "\u56DE\u6536\u7AD9\u6839\u76EE\u5F55\u4E0B\u975E SID \u9879\u672A\u7EB3\u5165\u626B\u63CF");
                continue;
              }
              if (!config.includeOtherUsers && sid && child.name.toUpperCase() !== sid) {
                scan.markExcluded(`${bin}\\${child.name}`, "\u9ED8\u8BA4\u4EC5\u626B\u63CF\u5F53\u524D\u7528\u6237\u56DE\u6536\u7AD9");
                continue;
              }
              const sidDir = `${bin}\\${child.name}`;
              try {
                const sidStat = await fs7.lstat(toLongPath(sidDir));
                if (!sidStat.isDirectory() || sidStat.isSymbolicLink()) {
                  scan.markExcluded(sidDir, "SID \u76EE\u5F55\u4E0D\u662F\u666E\u901A\u76EE\u5F55\u6216\u5C5E\u4E8E\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
                  continue;
                }
              } catch (error) {
                const message = `\u65E0\u6CD5\u9A8C\u8BC1\u56DE\u6536\u7AD9 SID \u76EE\u5F55\uFF1A${errorMessage(error)}`;
                rootIncomplete = true;
                scan.markIncomplete(message, sidDir);
                scan.addError({ path: sidDir, message, code: errorCode(error) });
                continue;
              }
              let names;
              try {
                names = await fs7.readdir(toLongPath(sidDir));
              } catch (error) {
                const code = errorCode(error);
                if (config.includeOtherUsers || code !== "EPERM" && code !== "EACCES") {
                  const message = `\u65E0\u6CD5\u8BFB\u53D6\u56DE\u6536\u7AD9\u76EE\u5F55\uFF1A${errorMessage(error)}`;
                  rootIncomplete = true;
                  scan.markIncomplete(message, sidDir);
                  scan.addError({ path: sidDir, message, code });
                } else {
                  scan.markExcluded(sidDir, "\u5176\u4ED6\u7528\u6237\u56DE\u6536\u7AD9\u9ED8\u8BA4\u4E0D\u7EB3\u5165\u626B\u63CF\uFF1B\u5F53\u524D\u6743\u9650\u65E0\u6CD5\u8BFB\u53D6");
                }
                continue;
              }
              const remaining = MAX_ITEMS - emitted;
              if (remaining <= 0) {
                rootIncomplete = true;
                scan.markIncomplete(`\u56DE\u6536\u7AD9\u6E05\u7406\u9879\u8FBE\u5230\u4E0A\u9650\uFF08${MAX_ITEMS}\uFF09\uFF0C\u540E\u7EED\u5377\u672A\u7EE7\u7EED\u626B\u63CF`, bin);
                notifyTruncated(bin);
                scan.reportRoot(bin, "incomplete", "\u56DE\u6536\u7AD9\u9879\u76EE\u8FBE\u5230\u4E0A\u9650\uFF0C\u626B\u63CF\u5DF2\u622A\u65AD");
                finish();
                return;
              }
              const result = await analyzeRecycleSidDirectory(sidDir, drive, child.name, names, {
                signal: scan.signal,
                logger: scan.logger,
                addError: (error) => {
                  scan.markIncomplete(error.message, error.path);
                  scan.addError(error);
                },
                markExcluded: (target, reason) => scan.markExcluded(target, reason),
                limit: remaining
              });
              if (result.ignored > 0) {
                scan.markExcludedCount(result.ignored);
                scan.logger.debug("%s \u4E2D\u5FFD\u7565 %d \u4E2A\u975E $I/$R \u6587\u4EF6\uFF08\u5982 desktop.ini\uFF09", sidDir, result.ignored);
              }
              if (result.pairs.length || result.orphanInfos.length || result.orphanDatas.length) {
                scan.logger.debug(
                  "\u626B\u63CF %s\uFF1A\u6B63\u5E38\u914D\u5BF9 %d\uFF08\u5176\u4E2D $I \u635F\u574F %d\uFF09\uFF0C\u5B64\u7ACB $I %d\uFF0C\u5B64\u7ACB $R %d",
                  sidDir,
                  result.pairs.length,
                  result.pairs.filter((pair) => pair.broken).length,
                  result.orphanInfos.length,
                  result.orphanDatas.length
                );
              }
              for (const record of result.pairs) {
                emitted++;
                statItems.push({ drive, size: record.size });
                scan.emit(recyclePairToDraft(record));
              }
              for (const record of result.orphanInfos) {
                emitted++;
                statItems.push({ drive, size: 0, orphan: true });
                scan.emit(recycleOrphanToDraft(record));
              }
              for (const record of result.orphanDatas) {
                emitted++;
                statItems.push({ drive, size: record.size, orphan: true });
                scan.emit(recycleOrphanToDraft(record));
              }
              if (result.truncated) {
                rootIncomplete = true;
                scan.markIncomplete(`\u56DE\u6536\u7AD9 SID \u76EE\u5F55\u89E3\u6790\u8FBE\u5230\u9879\u76EE\u4E0A\u9650\uFF08${MAX_ITEMS}\uFF09`, bin);
                notifyTruncated(bin);
                scan.reportRoot(bin, "incomplete", "\u56DE\u6536\u7AD9\u9879\u76EE\u8FBE\u5230\u4E0A\u9650\uFF0C\u626B\u63CF\u5DF2\u622A\u65AD");
                finish();
                return;
              }
            }
            scan.reportRoot(bin, rootIncomplete ? "incomplete" : "scanned", rootIncomplete ? "\u672C\u5377\u5B58\u5728\u65E0\u6CD5\u8BFB\u53D6\u7684 SID \u76EE\u5F55" : void 0);
          }
          finish();
        },
        clean: cleanRecycleItems
      })
    );
  }
});

// packages/plugins/recycle/src/worker-entry.ts
var name = index_default.name;
var version = index_default.version;
var kind = "cleaner";
var inject = index_default.inject;
var description = index_default.description;
var Config2 = index_default.Config;
function apply(ctx, config) {
  return index_default.apply(ctx, config);
}
export {
  Config2 as Config,
  apply,
  description,
  inject,
  kind,
  name,
  version
};
