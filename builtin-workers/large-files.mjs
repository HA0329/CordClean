import { createRequire as __cc_createRequire } from 'node:module';const require = __cc_createRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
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
    var __export = (target, all) => {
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
    __export(index_exports, {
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
        const buffer = [];
        for (let i = 0; i < hex.length; i += 2) {
          buffer.push(parseInt(`${hex[i]}${hex[i + 1]}`, 16));
        }
        return Uint8Array.from(buffer).buffer;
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

// packages/plugins/large-files/src/index.ts
var import_schemastery = __toESM(require_lib2(), 1);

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
  asOf: "v0.36.2.5",
  version: "0.36.2.5",
  generatedBy: "pnpm facts",
  source: "docs/project-facts.json",
  facts: {
    plugins: 13,
    defaultEnabledPlugins: 9,
    activePlugins: 9,
    tasks: 38,
    rpcMethods: 84,
    ruleCategories: 37,
    rules: 395,
    testFiles: 167,
    testCases: 1331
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
function basename(path3) {
  const normalized = path3.replace(/[\\/]+$/, "");
  const index = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
  return index >= 0 ? normalized.slice(index + 1) : normalized;
}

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
function pathKey(input) {
  return normalizePath(input).toLowerCase();
}
function isSubPath(parent, child) {
  const p = pathKey(parent);
  const c = pathKey(child);
  if (p === c) return true;
  const prefix = p.endsWith("\\") ? p : p + "\\";
  return c.startsWith(prefix);
}
function toLongPath(input) {
  const path3 = normalizePath(input);
  if (!path3) return path3;
  if (path3.startsWith("\\\\?\\") || path3.startsWith("\\\\.\\")) return path3;
  if (path3.startsWith("\\\\")) {
    if (path3.slice(2).split("\\").filter(Boolean).length < 2) return path3;
    return "\\\\?\\UNC\\" + path3.slice(2);
  }
  if (/^[a-zA-Z]:\\/.test(path3)) return "\\\\?\\" + path3;
  return path3;
}
function parentPath(input) {
  const path3 = normalizePath(input);
  const dir = win32.dirname(path3);
  return dir === path3 ? path3 : dir;
}

// packages/utils/src/walk.ts
import { promises as fs } from "node:fs";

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

// packages/utils/src/walk-index.ts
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

// packages/utils/src/walk.ts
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
      const stat = stats[i];
      yield {
        path: dir + "\\" + files[i].name,
        name: files[i].name,
        isDirectory: false,
        size: stat?.size ?? 0,
        mtimeMs: stat?.mtimeMs ?? 0,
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
async function exists(path3) {
  try {
    await fs.lstat(toLongPath(path3));
    return true;
  } catch {
    return false;
  }
}

// packages/utils/src/proc.ts
import { execFile } from "node:child_process";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);

// packages/utils/src/log-file.ts
var DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
var FLUSH_BYTES = 64 * 1024;

// packages/utils/src/restart-manager.ts
var SCRIPT = String.raw`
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

// packages/plugins/large-files/src/exclude.ts
import path from "node:path";
var RUNTIME_EXTENSIONS = /* @__PURE__ */ new Set([".dll", ".exe", ".sys", ".drv", ".node", ".pdb", ".lib", ".so", ".dylib", ".msi", ".msix"]);
function appPathPrefixes(env) {
  const values = [
    env.programFiles,
    env.programFilesX86,
    env.windowsDir,
    env.programData,
    env.localAppData ? path.join(env.localAppData, "Programs") : void 0,
    env.userProfile ? path.join(env.userProfile, "AppData", "Local", "Programs") : void 0
  ].filter((value) => typeof value === "string" && value.trim().length > 0);
  return [...new Set(values.map((value) => path.resolve(value).toLowerCase()))];
}
function shouldExcludeLargeFile(target, env) {
  const resolved = path.resolve(target);
  const lower = resolved.toLowerCase();
  if (RUNTIME_EXTENSIONS.has(path.extname(lower))) return true;
  return appPathPrefixes(env).some((prefix) => lower === prefix || lower.startsWith(prefix + path.sep));
}

// packages/plugins/large-files/src/insights.ts
import path2 from "node:path";
var DAY_MS = 864e5;
var RECENT_DAYS = 30;
var OLD_DAYS = 365;
function directoryLabel(roots, directory) {
  let matchedRoot = "";
  for (const root of roots) {
    if (isSubPath(root, directory) && root.length > matchedRoot.length) matchedRoot = root;
  }
  if (!matchedRoot) return path2.basename(directory) || directory;
  const relative = path2.relative(matchedRoot, directory).replace(/\//g, "\\");
  if (!relative || relative === ".") return path2.basename(matchedRoot) || matchedRoot;
  return relative.split("\\").filter(Boolean).slice(-2).join("\\");
}
function extensionLabel(filePath) {
  const extension = path2.extname(filePath).toLowerCase();
  return extension && extension.length <= 20 ? extension : "\u65E0\u6269\u5C55\u540D";
}
function addBucket(map, key, label, size) {
  const current = map.get(key);
  if (current) {
    current.bytes += size;
    current.count++;
  } else {
    map.set(key, { label, bytes: size, count: 1 });
  }
}
function sortedBuckets(map, limit) {
  return [...map.entries()].map(([key, bucket]) => ({ ...bucket, key })).sort((a, b) => b.bytes - a.bytes || b.count - a.count || a.key.localeCompare(b.key)).slice(0, limit).map(({ key: _key, ...bucket }) => bucket);
}
function createLargeFilesInsightBuilder(roots, now = Date.now()) {
  const directoryBuckets = /* @__PURE__ */ new Map();
  const extensionBuckets = /* @__PURE__ */ new Map();
  let hits = 0;
  let totalBytes = 0;
  let topFile;
  let oldCount = 0;
  let oldBytes = 0;
  let recentCount = 0;
  let recentBytes = 0;
  return {
    add(file) {
      const size = Number.isFinite(file.size) && file.size > 0 ? file.size : 0;
      hits++;
      totalBytes += size;
      const directory = path2.dirname(file.path);
      const directoryKey = directory.toLowerCase();
      addBucket(directoryBuckets, directoryKey, directoryLabel(roots, directory), size);
      const extension = extensionLabel(file.path);
      addBucket(extensionBuckets, extension, extension, size);
      if (!topFile || size > topFile.size) {
        topFile = {
          name: path2.basename(file.path),
          size,
          directory: directoryLabel(roots, directory)
        };
      }
      const mtimeMs = Number(file.mtimeMs);
      if (Number.isFinite(mtimeMs) && mtimeMs > 0) {
        const age = now - mtimeMs;
        if (age >= OLD_DAYS * DAY_MS) {
          oldCount++;
          oldBytes += size;
        } else if (age <= RECENT_DAYS * DAY_MS) {
          recentCount++;
          recentBytes += size;
        }
      }
    },
    finish(meta) {
      return {
        scannedAt: meta.scannedAt,
        roots: [...roots],
        threshold: meta.threshold,
        traversed: meta.traversed,
        hits,
        reported: meta.reported,
        totalBytes,
        excluded: meta.excluded,
        elapsedMs: meta.elapsedMs,
        truncated: meta.truncated,
        errors: meta.errors,
        topDirectories: sortedBuckets(directoryBuckets, 3),
        topExtensions: sortedBuckets(extensionBuckets, 3),
        ...topFile ? { topFile } : {},
        oldCount,
        oldBytes,
        recentCount,
        recentBytes
      };
    }
  };
}
function buildLargeFilesCountView(insight) {
  if (!insight) return { value: 0, text: "\u5C1A\u672A\u626B\u63CF" };
  return { value: insight.hits, text: `${insight.hits} \u4E2A \xB7 ${formatBytes(insight.totalBytes)}` };
}
function buildLargeFilesFocusView(insight) {
  if (!insight) {
    return { items: ["\u5C1A\u672A\u8FD0\u884C\u5927\u6587\u4EF6\u626B\u63CF", "\u5728\u300C\u626B\u63CF\u4E0E\u6E05\u7406\u300D\u4E2D\u52FE\u9009\u300C\u5927\u6587\u4EF6\u300D\u5F00\u59CB\u5206\u6790"] };
  }
  const items = [];
  if (insight.hits === 0) {
    items.push(`\u672A\u53D1\u73B0 \u2265 ${formatBytes(insight.threshold)} \u7684\u5927\u6587\u4EF6`);
  } else {
    for (const bucket of insight.topDirectories.slice(0, 2)) {
      items.push(`\u76EE\u5F55\uFF1A${bucket.label} \xB7 ${formatBytes(bucket.bytes)}\uFF08${bucket.count} \u4E2A\uFF09`);
    }
    const extension = insight.topExtensions[0];
    if (extension) items.push(`\u7C7B\u578B\uFF1A${extension.label} \xB7 ${formatBytes(extension.bytes)}\uFF08${extension.count} \u4E2A\uFF09`);
    if (insight.topFile) {
      items.push(`\u6700\u5927\uFF1A${insight.topFile.name} \xB7 ${formatBytes(insight.topFile.size)}\uFF08${insight.topFile.directory}\uFF09`);
    }
    if (insight.oldCount > 0) {
      items.push(`\u8F83\u65E9\uFF1A\u8D85\u8FC7 1 \u5E74 \xB7 ${insight.oldCount} \u4E2A / ${formatBytes(insight.oldBytes)}`);
    } else if (insight.recentCount > 0) {
      items.push(`\u8FD1\u671F\uFF1A30 \u5929\u5185 \xB7 ${insight.recentCount} \u4E2A / ${formatBytes(insight.recentBytes)}`);
    }
  }
  const status = insight.truncated ? "\u8FBE\u5230\u6761\u76EE\u4E0A\u9650" : insight.errors > 0 ? `${insight.errors} \u4E2A\u626B\u63CF\u63D0\u793A` : "\u5B8C\u6574";
  items.push(`\u626B\u63CF\uFF1A${formatTime(insight.scannedAt)} \xB7 \u904D\u5386 ${insight.traversed} \u9879 \xB7 ${status}`);
  const scope = insight.roots.map((root) => path2.basename(root) || root).slice(0, 3).join("\u3001");
  items.push(`\u8303\u56F4\uFF1A${scope}${insight.roots.length > 3 ? " \u7B49" : ""} \xB7 \u9608\u503C ${formatBytes(insight.threshold)}`);
  return { items: items.slice(0, 8) };
}

// packages/plugins/large-files/src/index.ts
var Config = import_schemastery.default.object({
  thresholdMb: import_schemastery.default.number().default(0).description("\u5927\u6587\u4EF6\u9608\u503C\uFF08MB\uFF09\u30020 \u8868\u793A\u8DDF\u968F\u5168\u5C40\u8BBE\u7F6E\u300C\u5927\u6587\u4EF6\u9608\u503C\u300D\uFF0C\u5927\u4E8E 0 \u65F6\u8986\u76D6\u5168\u5C40\u8BBE\u7F6E"),
  limit: import_schemastery.default.number().default(80).description("\u6700\u591A\u4E0A\u62A5\u7684\u6587\u4EF6\u6570\u91CF\uFF0C\u6309\u4F53\u79EF\u4ECE\u5927\u5230\u5C0F\u53D6\u524D N \u4E2A"),
  excludeSystem: import_schemastery.default.boolean().default(true).description("\u8DF3\u8FC7 node_modules\u3001.git\u3001\u56DE\u6536\u7AD9\u3001\u7CFB\u7EDF\u5377\u4FE1\u606F\u4E0E AppData\\Local\\Temp \u7B49\u76EE\u5F55\uFF08\u5168\u5C40\u8BBE\u7F6E\u91CC\u7684\u6392\u9664\u7247\u6BB5\u59CB\u7EC8\u751F\u6548\uFF09")
});
var PROGRESS_EVERY = 5e3;
var FALLBACK_THRESHOLD = 100 * 1024 ** 2;
var contributes = {
  slots: [
    {
      slot: "overview.cards",
      id: "large-files-insight-count",
      type: "metric",
      title: "\u5927\u6587\u4EF6\u5019\u9009",
      description: "\u6700\u8FD1\u4E00\u6B21\u5927\u6587\u4EF6\u626B\u63CF\u7684\u5019\u9009\u6570\u91CF\u4E0E\u603B\u4F53\u79EF\uFF08\u6309\u5F53\u524D\u9608\u503C\uFF09",
      resolve: "large-files-insight-count",
      refreshMs: 5e3,
      order: 40,
      fallback: { value: 0, text: "\u5C1A\u672A\u626B\u63CF" }
    },
    {
      slot: "overview.cards",
      id: "large-files-insight-focus",
      type: "list",
      title: "\u5927\u6587\u4EF6\u5360\u7528\u7126\u70B9",
      description: "\u6700\u5927\u76EE\u5F55\u3001\u6587\u4EF6\u7C7B\u578B\u3001\u6700\u5927\u6587\u4EF6\u4E0E\u626B\u63CF\u72B6\u6001\uFF08\u672C\u6B21\u8FD0\u884C\u6709\u6548\uFF09",
      resolve: "large-files-insight-focus",
      refreshMs: 5e3,
      order: 41,
      fallback: { items: ["\u5C1A\u672A\u8FD0\u884C\u5927\u6587\u4EF6\u626B\u63CF", "\u5728\u300C\u626B\u63CF\u4E0E\u6E05\u7406\u300D\u4E2D\u52FE\u9009\u300C\u5927\u6587\u4EF6\u300D\u5F00\u59CB\u5206\u6790"] }
    }
  ]
};
var TopFiles = class {
  constructor(capacity, compare) {
    this.capacity = capacity;
    this.compare = compare;
  }
  heap = [];
  get size() {
    return this.heap.length;
  }
  push(value) {
    if (this.capacity <= 0) return;
    if (this.heap.length < this.capacity) {
      this.heap.push(value);
      this.siftUp(this.heap.length - 1);
      return;
    }
    if (this.compare(value, this.heap[0]) <= 0) return;
    this.heap[0] = value;
    this.siftDown(0);
  }
  /** 取出全部候选并按体积从大到小排序 */
  drain() {
    return this.heap.sort((a, b) => this.compare(b, a));
  }
  siftUp(index) {
    const heap = this.heap;
    let i = index;
    while (i > 0) {
      const parent = i - 1 >> 1;
      if (this.compare(heap[i], heap[parent]) >= 0) break;
      const temp = heap[i];
      heap[i] = heap[parent];
      heap[parent] = temp;
      i = parent;
    }
  }
  siftDown(index) {
    const heap = this.heap;
    let i = index;
    for (; ; ) {
      const left = i * 2 + 1;
      const right = left + 1;
      let smallest = i;
      if (left < heap.length && this.compare(heap[left], heap[smallest]) < 0) smallest = left;
      if (right < heap.length && this.compare(heap[right], heap[smallest]) < 0) smallest = right;
      if (smallest === i) break;
      const temp = heap[i];
      heap[i] = heap[smallest];
      heap[smallest] = temp;
      i = smallest;
    }
  }
};
function clampInt(value, min, max, fallback) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}
function containsSegments(haystack, fragment) {
  if (typeof fragment !== "string") return false;
  const segments = fragment.toLowerCase().replace(/\//g, "\\").split("\\").filter(Boolean);
  if (!segments.length) return false;
  return haystack.includes("\\" + segments.join("\\") + "\\");
}
async function setupLargeFilesPlugin(ctx, config) {
  const env = ctx.system.env;
  let lastInsight;
  const resolveRoots = () => {
    const analysis = ctx.settings.get().analysis;
    const configured = [...analysis.roots, ...analysis.readOnlyRoots ?? []].filter((root) => typeof root === "string" && root.trim().length > 0).map((root) => normalizePath(String(root)));
    return configured.length ? configured : [normalizePath(env.userProfile)];
  };
  const resolveCleanupRoots = () => {
    const analysis = ctx.settings.get().analysis;
    const configured = analysis.roots.filter((root) => typeof root === "string" && root.trim().length > 0).map((root) => normalizePath(String(root)));
    if (configured.length) return configured;
    return (analysis.readOnlyRoots ?? []).some((root) => typeof root === "string" && root.trim().length > 0) ? [] : [normalizePath(env.userProfile)];
  };
  const resolveThreshold = () => {
    const overrideMb = Number(config.thresholdMb);
    if (Number.isFinite(overrideMb) && overrideMb > 0) return Math.round(overrideMb * 1024 * 1024);
    const preset = Number(ctx.settings.get().scan.largeFileThreshold);
    return Number.isFinite(preset) && preset > 0 ? Math.round(preset) : FALLBACK_THRESHOLD;
  };
  ctx.effect(() => {
    let disposers = [];
    const declare = () => {
      for (const dispose of disposers) dispose();
      disposers = [];
      for (const root of resolveCleanupRoots()) {
        disposers.push(ctx.pathPolicy.addRoot(root, "large-files"));
      }
    };
    declare();
    const off = ctx.settings.onChange(() => declare());
    return () => {
      off();
      for (const dispose of disposers) dispose();
      disposers = [];
    };
  });
  ctx.effect(() => ctx.ui.resolve("large-files", "large-files-insight-count", () => buildLargeFilesCountView(lastInsight)));
  ctx.effect(() => ctx.ui.resolve("large-files", "large-files-insight-focus", () => buildLargeFilesFocusView(lastInsight)));
  ctx.effect(
    () => ctx.cleaner.define({
      id: "large-files",
      name: "\u5927\u6587\u4EF6",
      description: "\u626B\u63CF\u6307\u5B9A\u8303\u56F4\u5185\u6700\u5360\u7A7A\u95F4\u7684\u5927\u6587\u4EF6\uFF0C\u53EA\u62A5\u544A\u4E0D\u6539\u52A8\uFF0C\u7531\u4F60\u786E\u8BA4\u540E\u518D\u5220\u9664",
      category: "disk",
      risk: "caution",
      icon: "files",
      defaultSelected: false,
      targets: resolveRoots(),
      tips: [
        "\u672C\u4EFB\u52A1\u53EA\u505A\u5206\u6790\uFF0C\u9ED8\u8BA4\u4E0D\u4F1A\u52FE\u9009\u4EFB\u4F55\u6587\u4EF6",
        "\u9ED8\u8BA4\u8DF3\u8FC7 node_modules\u3001.git\u3001\u56DE\u6536\u7AD9\u3001\u7CFB\u7EDF\u5377\u4FE1\u606F\u4E0E\u4E34\u65F6\u76EE\u5F55",
        "\u6392\u9664\u5E94\u7528/\u7CFB\u7EDF\u76EE\u5F55\u4E0E\u8FD0\u884C\u5E93\uFF08.dll/.exe/.sys \u7B49\uFF09\uFF0C\u907F\u514D\u628A\u7A0B\u5E8F\u6587\u4EF6\u5F53\u5783\u573E",
        "\u4F4D\u4E8E\u53D7\u4FDD\u62A4\u76EE\u5F55\uFF08\u6587\u6863\u3001\u684C\u9762\u3001\u4E0B\u8F7D\u7B49\uFF09\u7684\u6587\u4EF6\u53EA\u80FD\u624B\u52A8\u5220\u9664",
        "\u53EA\u8BFB\u5206\u6790\u8303\u56F4\uFF08\u4F8B\u5982 AI \u5EFA\u8BAE\u65B0\u589E\u7684\u6839\uFF09\u53EA\u53C2\u4E0E\u626B\u63CF\uFF0C\u4E0D\u6388\u6743\u6E05\u7406\uFF1B\u9700\u5728\u8BBE\u7F6E\u4E2D\u624B\u52A8\u52A0\u5165\u626B\u63CF\u6839\u540E\u624D\u53EF\u6E05\u7406",
        "\u5220\u9664\u4F1A\u7ECF\u8FC7\u5185\u6838\u9694\u79BB\u533A\uFF0C\u53EF\u5728\u9694\u79BB\u533A\u4E2D\u6062\u590D",
        "\u626B\u63CF\u5B8C\u6210\u540E\uFF0C\u6982\u89C8\u300C\u63D2\u4EF6\u5361\u7247\u300D\u4F1A\u663E\u793A\u672C\u6B21\u8FD0\u884C\u4E2D\u7684\u5019\u9009\u6570\u91CF\u3001\u6700\u5927\u76EE\u5F55/\u7C7B\u578B\u4E0E\u6700\u65E9\u6587\u4EF6\uFF08\u91CD\u8F7D\u540E\u91CD\u7F6E\uFF09"
      ],
      estimatedMs: 8e3,
      async scan(scan) {
        const settings = ctx.settings.get();
        const roots = resolveRoots();
        const threshold = resolveThreshold();
        const limit = clampInt(config.limit, 1, 2e4, 80);
        const maxEntries = clampInt(settings.scan.maxEntriesPerTask, 1e3, 5e6, 4e5);
        const maxDepth = clampInt(settings.scan.maxDepth, 1, 128, 32);
        const excludes = Array.isArray(settings.analysis.excludes) ? settings.analysis.excludes : [];
        const skipNames = config.excludeSystem ? /* @__PURE__ */ new Set(["node_modules", ".git", "$recycle.bin", "system volume information"]) : /* @__PURE__ */ new Set();
        const skipTrees = config.excludeSystem ? [normalizePath(env.localAppData + "\\Temp")] : [];
        const shouldEnter = (dir) => {
          if (skipNames.size) {
            if (skipNames.has(basename(dir).toLowerCase())) {
              scan.markExcluded(dir, "\u7CFB\u7EDF/\u4F9D\u8D56\u566A\u58F0\u76EE\u5F55");
              return false;
            }
            if (skipTrees.some((tree) => isSubPath(tree, dir))) {
              scan.markExcluded(dir, "\u4E34\u65F6\u76EE\u5F55\u6392\u9664\u89C4\u5219");
              return false;
            }
          }
          if (excludes.length) {
            const haystack = "\\" + pathKey(dir) + "\\";
            for (const fragment of excludes) {
              if (containsSegments(haystack, fragment)) {
                scan.markExcluded(dir, `\u7528\u6237\u6392\u9664\u89C4\u5219\uFF1A${fragment}`);
                return false;
              }
            }
          }
          return true;
        };
        const startedAt = Date.now();
        const heap = new TopFiles(limit, (a, b) => a.size - b.size);
        const seen = /* @__PURE__ */ new Set();
        const trackSeen = roots.length > 1;
        let traversed = 0;
        let remaining = maxEntries;
        let hits = 0;
        let excluded = 0;
        let truncated = false;
        let scannerErrors = 0;
        const insights = createLargeFilesInsightBuilder(roots, startedAt);
        for (const root of roots) {
          scan.throwIfAborted();
          if (remaining <= 0) {
            truncated = true;
            break;
          }
          if (!shouldEnter(root)) {
            scan.reportRoot(root, "excluded", "\u626B\u63CF\u6839\u547D\u4E2D\u6392\u9664\u89C4\u5219");
            continue;
          }
          if (!await exists(root)) {
            scan.reportRoot(root, "inaccessible", "\u626B\u63CF\u6839\u4E0D\u5B58\u5728\u6216\u65E0\u6CD5\u8BBF\u95EE");
            scannerErrors++;
            scan.addError({ path: root, message: "\u626B\u63CF\u6839\u4E0D\u5B58\u5728\u6216\u65E0\u6CD5\u8BBF\u95EE" });
            continue;
          }
          scan.reportRoot(root, "scanned");
          for await (const entry of walk(root, {
            signal: scan.signal,
            maxDepth,
            maxEntries: remaining,
            shouldEnter,
            onError: (target, error) => {
              const message = errorMessage(error);
              scannerErrors++;
              scan.addError({ path: target, message });
              scan.markIncomplete(`\u76EE\u5F55\u6216\u6587\u4EF6\u65E0\u6CD5\u8BFB\u53D6\uFF1A${message}`, target);
            },
            onSkip: (target, reason) => {
              if (reason === "link") scan.markExcluded(target, "\u7B26\u53F7\u94FE\u63A5/\u8054\u63A5\u70B9\u4E0D\u8DDF\u968F\u626B\u63CF");
              else scan.markIncomplete(reason === "max-depth" ? `\u8FBE\u5230\u6700\u5927\u626B\u63CF\u6DF1\u5EA6 ${maxDepth}` : "\u8FBE\u5230\u76EE\u5F55\u6761\u76EE\u626B\u63CF\u4E0A\u9650", target);
            }
          })) {
            traversed++;
            remaining--;
            if (entry.isDirectory) {
              scan.count("directory");
              continue;
            }
            if (traversed % PROGRESS_EVERY === 0) {
              scan.logger.info(`\u5DF2\u904D\u5386 ${traversed} \u4E2A\u6761\u76EE\uFF0C\u5F53\u524D\u5019\u9009\u5927\u6587\u4EF6 ${hits} \u4E2A`);
            }
            if (entry.size < threshold) continue;
            if (shouldExcludeLargeFile(entry.path, scan.env)) {
              excluded++;
              continue;
            }
            if (trackSeen) {
              const key = pathKey(entry.path);
              if (seen.has(key)) continue;
              seen.add(key);
            }
            hits++;
            insights.add({ path: entry.path, size: entry.size, mtimeMs: entry.mtimeMs });
            heap.push({ path: entry.path, size: entry.size, mtimeMs: entry.mtimeMs });
          }
        }
        scan.throwIfAborted();
        const top = heap.drain();
        for (const file of top) {
          const locked = scan.pathPolicy.isProtected(file.path);
          scan.emit({
            path: file.path,
            size: file.size,
            risk: "caution",
            defaultSelected: false,
            note: locked ? `\u4FEE\u6539\u4E8E ${formatTime(file.mtimeMs)}\uFF0C\u4F4D\u4E8E\u53D7\u4FDD\u62A4\u76EE\u5F55\uFF0C\u4EC5\u652F\u6301\u624B\u52A8\u5220\u9664` : `\u4FEE\u6539\u4E8E ${formatTime(file.mtimeMs)}`,
            meta: { mtime: file.mtimeMs, dir: parentPath(file.path) }
          });
        }
        const elapsed = Date.now() - startedAt;
        const incomplete = truncated || remaining <= 0;
        lastInsight = insights.finish({
          scannedAt: Date.now(),
          threshold,
          traversed,
          reported: top.length,
          excluded,
          elapsedMs: elapsed,
          truncated: incomplete,
          errors: scannerErrors
        });
        scan.logger.info(
          `\u5927\u6587\u4EF6\u626B\u63CF\u7EDF\u8BA1\uFF1A\u6839 ${roots.length} \u4E2A\uFF0C\u904D\u5386 ${traversed} \u4E2A\u6761\u76EE\uFF0C${formatBytes(threshold)} \u4EE5\u4E0A ${hits} \u4E2A\u6587\u4EF6\uFF0C\u4E0A\u62A5 ${top.length} \u4E2A\uFF0C\u7528\u65F6 ${elapsed} ms\uFF0C\u6700\u5927\u76EE\u5F55 ${lastInsight.topDirectories[0]?.label ?? "\u65E0"}`
        );
        if (incomplete) {
          scan.addError({
            path: roots.join(", "),
            message: `\u904D\u5386\u6761\u76EE\u6570\u8FBE\u5230\u4E0A\u9650\uFF08${maxEntries}\uFF09\uFF0C\u5927\u6587\u4EF6\u7ED3\u679C\u53EF\u80FD\u4E0D\u5B8C\u6574`
          });
        }
      }
    })
  );
}
var index_default = defineCleanerPlugin({
  name: "large-files",
  version: "2.0.0",
  description: "\u5728\u6307\u5B9A\u8303\u56F4\u5185\u627E\u51FA\u6700\u5360\u7A7A\u95F4\u7684\u5927\u6587\u4EF6\uFF0C\u5E76\u6C47\u603B\u5019\u9009\u3001\u76EE\u5F55/\u7C7B\u578B\u5206\u5E03\u4E0E\u8F83\u65E9\u6587\u4EF6\uFF08\u53EA\u62A5\u544A\uFF0C\u4E0D\u4E3B\u52A8\u5220\u9664\uFF09",
  tasks: ["large-files"],
  inject: ["cleaner", "pathPolicy", "system", "settings", "ui"],
  contributes,
  Config,
  async setup(ctx, config) {
    await setupLargeFilesPlugin(ctx, config);
  }
});

// packages/plugins/large-files/src/worker-entry.ts
var name = "large-files";
var version = "2.0.0";
var kind = "cleaner";
var inject = ["cleaner", "pathPolicy", "system", "settings", "ui"];
var description = "\u5728\u6307\u5B9A\u8303\u56F4\u5185\u627E\u51FA\u6700\u5360\u7A7A\u95F4\u7684\u5927\u6587\u4EF6\uFF0C\u5E76\u6C47\u603B\u5019\u9009\u3001\u76EE\u5F55/\u7C7B\u578B\u5206\u5E03\u4E0E\u8F83\u65E9\u6587\u4EF6\uFF08\u53EA\u62A5\u544A\uFF0C\u4E0D\u4E3B\u52A8\u5220\u9664\uFF09";
function Config2(raw) {
  const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const threshold = Number(input.thresholdMb);
  const limit = Number(input.limit);
  return {
    thresholdMb: Number.isFinite(threshold) && threshold > 0 ? threshold : 0,
    limit: Number.isFinite(limit) && limit > 0 ? limit : 80,
    excludeSystem: input.excludeSystem !== false
  };
}
async function apply(ctx, rawConfig) {
  await setupLargeFilesPlugin(ctx, Config2(rawConfig));
}
export {
  Config2 as Config,
  apply,
  contributes,
  description,
  inject,
  kind,
  name,
  version
};
