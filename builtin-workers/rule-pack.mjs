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

// packages/plugins/rule-pack/src/index.ts
var import_schemastery = __toESM(require_lib2(), 1);
import { realpathSync, promises as fs2 } from "node:fs";
import path from "node:path";

// packages/shared/src/rules.ts
var CURRENT_RULE_SCHEMA_VERSION = 2;
var SUPPORTED_RULE_SCHEMA_VERSIONS = [1, 2];
function ruleSchemaIssue(message, ruleId) {
  return { level: "error", ...ruleId ? { ruleId } : {}, message };
}
function collectRuleObjects(input) {
  if (Array.isArray(input)) return input;
  if (!input || typeof input !== "object") return [];
  const document = input;
  if (Array.isArray(document.rules)) return document.rules;
  if (Array.isArray(document.categories)) {
    return document.categories.flatMap((category) => {
      if (!category || typeof category !== "object") return [];
      const rules = category.rules;
      return Array.isArray(rules) ? rules : [];
    });
  }
  return [];
}
function normalizeRuleSchema(input, packSchemaVersion) {
  const issues = [];
  const document = input && typeof input === "object" && !Array.isArray(input) ? input : void 0;
  const declaredRaw = packSchemaVersion !== void 0 ? packSchemaVersion : document?.schemaVersion;
  const declaredVersion = declaredRaw === void 0 ? 1 : declaredRaw;
  if (typeof declaredVersion !== "number" || !Number.isInteger(declaredVersion) || !SUPPORTED_RULE_SCHEMA_VERSIONS.includes(declaredVersion)) {
    issues.push(ruleSchemaIssue(`\u4E0D\u652F\u6301\u7684\u89C4\u5219 schemaVersion=${String(declaredVersion)}\uFF08\u652F\u6301\uFF1A${SUPPORTED_RULE_SCHEMA_VERSIONS.join(" / ")}\uFF09`));
    return { schemaVersion: 0, declaredVersion: typeof declaredVersion === "number" ? declaredVersion : 1, migrated: false, rules: [], issues };
  }
  const rawRules = collectRuleObjects(input);
  const rules = [];
  for (const raw of rawRules) {
    const rule = raw;
    if (!rule || typeof rule !== "object") continue;
    if (rule.schemaVersion !== void 0) {
      if (typeof rule.schemaVersion !== "number" || !Number.isInteger(rule.schemaVersion) || !SUPPORTED_RULE_SCHEMA_VERSIONS.includes(rule.schemaVersion)) {
        issues.push(ruleSchemaIssue(`\u89C4\u5219 ${String(rule.id ?? "(\u672A\u547D\u540D)")} \u7684 schemaVersion=${String(rule.schemaVersion)} \u4E0D\u53D7\u652F\u6301\uFF08\u652F\u6301\uFF1A${SUPPORTED_RULE_SCHEMA_VERSIONS.join(" / ")}\uFF09`, rule.id));
        continue;
      }
    }
    rules.push({ ...rule, schemaVersion: CURRENT_RULE_SCHEMA_VERSION });
  }
  return {
    schemaVersion: CURRENT_RULE_SCHEMA_VERSION,
    declaredVersion,
    migrated: declaredVersion < CURRENT_RULE_SCHEMA_VERSION || rawRules.some((raw) => raw && typeof raw === "object" && raw.schemaVersion === void 0),
    rules,
    issues
  };
}
var SUPPORTED_RULE_TYPES = [
  "clear_dir",
  "delete_dir",
  "glob_files",
  "glob_dirs",
  "files_by_rule",
  "find_dirs",
  "compact_db"
];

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

// packages/plugins/rule-pack/rules/catalog.json
var catalog_default = {
  schemaVersion: 2,
  version: 1,
  generatedFrom: "PC-Cleaner 0.9.11\uFF08rules.json version 0.9.9\uFF1B\u540C\u6B65 2026-10-28\uFF09",
  description: "PC Junk Cleaner \u5185\u7F6E\u6E05\u7406\u89C4\u5219\uFF08\u57FA\u4E8E\u672C\u673A\u5B9E\u6D4B + BleachBit/Dism++ \u5438\u6536\u6269\u5145\uFF09\u3002v0.9.3 \u5B89\u5168\u52A0\u56FA\uFF1A\u5220\u9664 clear_dir %LOCALAPPDATA%/npm-cache \u7236\u89C4\u5219\uFF08\u5B83\u4F1A\u8FDE\u5E26\u6E05\u7A7A\u6B63\u5728\u8FD0\u884C\u7684 npx/AI \u5DE5\u5177\uFF0C\u6539\u4E3A\u53EA\u6E05 _npx/_cacache/_logs\uFF09\uFF1B\u5220\u9664\u5FAE\u4FE1 3.x \u6570\u636E\u76EE\u5F55\u3001ProgramData/Package Cache\u3001WinSxS\u3001$Recycle.Bin\u3001System32/config/systemprofile \u7B49\u4E0D\u53EF\u9006\u6216\u4E0D\u53D7\u652F\u6301\u7684\u89C4\u5219\uFF1B\u65B0\u589E ALLOWED_CLEAR_UNDER_PROTECTED\uFF08%WINDIR%/System32/LogFiles \u4E0E %WINDIR%/System32/winevt/Logs \u4EC5\u5141\u8BB8\u6E05\u7A7A\u5185\u5BB9\uFF0C\u6839\u76EE\u5F55\u4E0D\u53EF\u5220\uFF09\uFF1B\u7F13\u5B58\u7C7B\u89C4\u5219\u6279\u91CF\u52A0 skip_if_in_use\uFF08\u88AB\u8FD0\u884C\u4E2D\u8FDB\u7A0B\u5360\u7528\u65F6\u8DF3\u8FC7\uFF09\uFF1Bfind_dirs \u4E00\u5F8B\u663E\u5F0F max_depth\uFF1Bchkdsk found.* \u7531 delete \u6539\u4E3A clear\u3002v0.9.2 \u589E\u5F3A\uFF08\u672C\u673A\u5B9E\u6D4B\u6821\u51C6\uFF09\uFF1A\u5FAE\u4FE1 4.x \u8865\u9F50 xplugin \u63D2\u4EF6\u6A21\u5757\uFF08\u672C\u673A 636MB\uFF09\u4E0E radium \u5C0F\u7A0B\u5E8F\u5BB9\u5668\u7F13\u5B58\uFF08\u672C\u673A 173MB\uFF09\u3001\u7F51\u7EDC\u7F13\u5B58\u901A\u914D net_*\u30013.x \u9057\u7559\u65E5\u5FD7\uFF1B\u5F00\u53D1\u7F13\u5B58\u8865\u9F50 npm _npx\uFF08\u672C\u673A 212MB\uFF09/ _cacache / _logs\u3001corepack\u3001\u5404\u76D8\u6839 pnpm store\u3001Maven \u4ED3\u5E93\u3001VS Code \u65E5\u5FD7\u3001JetBrains \u65E5\u5FD7\uFF1B\u65B0\u589E system_logs \u5206\u7C7B\uFF08DISM/CBS/waasmedic/SIH/NetSetup \u65E5\u5FD7\u3001System32\\LogFiles\u3001setupapi/setuperr \u5B89\u88C5\u65E5\u5FD7\u3001USOShared/USOPrivate \u66F4\u65B0\u72B6\u6001\u3001\u4F20\u9012\u4F18\u5316\u7F13\u5B58\u3001Panther\u3001security\\logs \u7B49\uFF09\uFF1B\u76F4\u64AD\u4F34\u4FA3\u8865\u9F50 perfectworldarena Partitions \u4E0E\u65E5\u5FD7\uFF1BSteam \u7740\u8272\u5668\u7F13\u5B58\u52A0\u89C4\u5219\u7EA7 max_depth \u907F\u514D\u904D\u5386\u4E0A\u767E GB \u6E38\u620F\u76EE\u5F55\u3002v0.9.1\uFF1A\u6240\u6709\u89C4\u5219\u6539\u7528\u6807\u51C6\u73AF\u5883\u53D8\u91CF/\u5E94\u7528\u9ED8\u8BA4\u4F4D\u7F6E\u8868\u8FBE\uFF0C\u8DE8\u673A\u5668\u3001\u8DE8\u7528\u6237\u7686\u53EF\u7528\uFF1B\u8865\u5145\u5FAE\u4FE1 4.x \u5347\u7EA7\u5305\u4E0E\u65E5\u5FD7\u7F13\u5B58\u3001NVIDIA App/Overlay \u754C\u9762\u7F13\u5B58\u3001WebView2 \u5D4C\u5165\u5F0F\u6D4F\u89C8\u5668\u7F13\u5B58\u3001\u672C\u5730\u6E38\u620F/\u76F4\u64AD\u4F34\u4FA3\u7F13\u5B58\u4E0E LocalLow GPU \u7F13\u5B58\u3002v0.9.0\uFF1ABleachBit \u6D4F\u89C8\u5668\u7AD9\u70B9\u6570\u636E\uFF08DOM/\u672C\u5730\u5B58\u50A8\u3001\u4F1A\u8BDD\u3001\u7AD9\u70B9\u504F\u597D\u3001\u767B\u5F55/\u8868\u5355\u6570\u636E\u3001\u641C\u7D22\u5F15\u64CE\u3001\u540C\u6B65\u6570\u636E\uFF09\u3001\u6D4F\u89C8\u5668\u6570\u636E\u5E93\u538B\u7F29\uFF08compact_db\uFF0CVACUUM \u91CA\u653E\u788E\u7247\u4E0D\u5220\u6570\u636E\uFF09\u3001Dism++ \u7A7A\u95F4\u56DE\u6536\u8865\u5145\uFF08Windows \u4E8B\u4EF6\u65E5\u5FD7\u3001\u5D29\u6E83\u5185\u5B58\u8F6C\u50A8 MEMORY.DMP\u3001.NET \u539F\u751F\u6620\u50CF\u7F13\u5B58\uFF09\u3002 v0.9.9 \u65B0\u589E\uFF1Abroken_shortcuts\uFF08\u5931\u6548\u5FEB\u6377\u65B9\u5F0F \u2014\u2014 \u7EAF Python \u89E3\u6790 .lnk\uFF0C\u53EA\u6E05\u300C\u76EE\u6807\u6240\u5728\u5377\u53EF\u8BBF\u95EE\u4F46\u76EE\u6807\u786E\u5B9E\u4E0D\u5B58\u5728\u300D\u7684\u6B7B\u94FE\uFF1B\u79BB\u7EBF\u76D8/\u79FB\u52A8\u76D8/\u7F51\u7EDC\u5171\u4EAB/URL/\u7CFB\u7EDF\u547D\u540D\u7A7A\u95F4\u4E00\u5F8B\u4E0D\u52A8\uFF0CStartup \u9ED8\u8BA4\u6392\u9664\uFF09\u4E0E usage_traces\uFF08\u4F7F\u7528\u75D5\u8FF9 \u2014\u2014 \u6700\u8FD1\u6587\u6863\u3001\u8DF3\u8F6C\u5217\u8868\u3001PowerShell \u547D\u4EE4\u5386\u53F2\uFF1B\u540C\u65F6\u628A Recent \u4ECE system_temp \u79FB\u51FA\uFF0C\u4E0D\u518D\u88AB safe \u5206\u7C7B\u9759\u9ED8\u6E05\u7A7A\uFF09\u3002\u5206\u7C7B\u6570 29\u3001\u76EE\u6807\u6570 276\u3002",
  categories: [
    {
      key: "system_temp",
      label: "\u7CFB\u7EDF\u4E34\u65F6\u6587\u4EF6",
      risk: "safe",
      categoryId: "system",
      rules: [
        {
          id: "system_temp-1",
          name: "\u7528\u6237\u4E34\u65F6\u6587\u4EF6",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%TEMP%"
          }
        },
        {
          id: "system_temp-2",
          name: "\u5D29\u6E83\u8F6C\u50A8\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/CrashDumps",
            skipIfInUse: true
          }
        },
        {
          id: "system_temp-3",
          name: "\u7F29\u7565\u56FE\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Windows/Explorer",
            pattern: "thumbcache_*.db",
            skipIfInUse: true
          }
        },
        {
          id: "system_temp-4",
          name: "\u56FE\u6807\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Windows/Explorer",
            pattern: "iconcache_*.db",
            skipIfInUse: true
          }
        },
        {
          id: "system_temp-5",
          name: "\u7F51\u9875\u7A97\u53E3\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/WebCache",
            skipIfInUse: true
          }
        },
        {
          id: "system_temp-6",
          name: "Windows \u9519\u8BEF\u62A5\u544A",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/WER",
            skipIfInUse: true
          }
        },
        {
          id: "system_temp-7",
          name: "Windows \u56FE\u6807/\u5B57\u4F53\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/Caches",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "system_temp-8",
          name: "\u7CFB\u7EDF\u4E91\u7AEF\u5B57\u4F53\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/FontCache/4/CloudFonts",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "gpu_caches",
      label: "GPU \u7740\u8272\u5668\u7F13\u5B58",
      risk: "safe",
      categoryId: "system",
      rules: [
        {
          id: "gpu_caches-1",
          name: "NVIDIA DXCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NVIDIA/DXCache",
            skipIfInUse: true
          }
        },
        {
          id: "gpu_caches-2",
          name: "NVIDIA GLCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NVIDIA/GLCache",
            skipIfInUse: true
          }
        },
        {
          id: "gpu_caches-3",
          name: "AMD DXCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/AMD/DXCache",
            skipIfInUse: true
          }
        },
        {
          id: "gpu_caches-4",
          name: "AMD GLCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/AMD/GLCache",
            skipIfInUse: true
          }
        },
        {
          id: "gpu_caches-5",
          name: "DirectX \u7740\u8272\u5668\u7F13\u5B58(D3DSCache)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/D3DSCache",
            skipIfInUse: true
          }
        },
        {
          id: "gpu_caches-6",
          name: "NVIDIA NV_Cache \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/NVIDIA Corporation/NV_Cache",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "gpu_caches-7",
          name: "NVIDIA DXCache(LocalLow)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/AppData/LocalLow/NVIDIA/DXCache",
            skipIfInUse: true
          }
        },
        {
          name: "NVIDIA \u8BA1\u7B97\u7F13\u5B58(ComputeCache)",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NVIDIA/ComputeCache",
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 gpu_caches/NVIDIA \u8BA1\u7B97\u7F13\u5B58(ComputeCache)\uFF1BGPU \u8BA1\u7B97\u7F13\u5B58\uFF0C\u53EF\u91CD\u5EFA",
          id: "gpu_caches-8",
          category: "gpu_caches",
          categoryLabel: "GPU \u7740\u8272\u5668\u7F13\u5B58",
          categoryId: "system",
          source: "imported",
          version: 1
        }
      ]
    },
    {
      key: "nvidia_app_cache",
      label: "NVIDIA \u5E94\u7528\u7F13\u5B58",
      risk: "safe",
      categoryId: "system",
      note: "NVIDIA App\uFF08GeForce Experience \u7684\u66FF\u4EE3\u54C1\uFF09\u4E0E NVIDIA Overlay \u5747\u57FA\u4E8E CEF\uFF08Chromium\uFF09\u754C\u9762\uFF0C\u5176 CefCache \u4E0E\u7EC4\u4EF6\u7F13\u5B58\u53EF\u5B89\u5168\u6E05\u7406\u5E76\u81EA\u52A8\u91CD\u5EFA\uFF0C\u4E0D\u5F71\u54CD\u9A71\u52A8\u4E0E\u6E38\u620F\u8BBE\u7F6E\u3002",
      rules: [
        {
          id: "nvidia_app_cache-1",
          name: "NVIDIA App \u754C\u9762\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NVIDIA Corporation/NVIDIA App/CefCache",
            skipIfInUse: true
          }
        },
        {
          id: "nvidia_app_cache-2",
          name: "NVIDIA Overlay \u754C\u9762\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NVIDIA Corporation/NVIDIA Overlay/CefCache",
            skipIfInUse: true
          }
        },
        {
          id: "nvidia_app_cache-3",
          name: "NVIDIA \u5E94\u7528\u8BC6\u522B\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NVIDIA Corporation/NVIDIA App/NvBackend/ApplicationOntology",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "nvidia_driver_cache",
      label: "NVIDIA \u9A71\u52A8\u66F4\u65B0\u7F13\u5B58",
      risk: "caution",
      categoryId: "system",
      note: "NVIDIA App \u66F4\u65B0\u9A71\u52A8\u540E\u6B8B\u7559\u7684\u4E0B\u8F7D\u5305\u4E0E\u89E3\u538B\u76EE\u5F55\uFF0C\u5E38\u53EF\u8FBE\u6570 GB\uFF1B\u53EA\u6E05 UpdateFramework/ota-artifacts \u4E0B\u7684\u7F13\u5B58\u548C\u65E7\u7248 GeForce Experience Downloader\uFF0C\u4E0D\u89E6\u78B0\u5DF2\u5B89\u88C5\u9A71\u52A8\u3001\u8BBE\u7F6E\u4E0E\u8D26\u53F7\u3002\u6E05\u7406\u524D\u8BF7\u9000\u51FA NVIDIA App\uFF0C\u4E14\u4E0D\u8981\u5728\u9A71\u52A8\u4E0B\u8F7D/\u5B89\u88C5\u8FC7\u7A0B\u4E2D\u6E05\u7406\u3002",
      rules: [
        {
          id: "nvidia_driver_cache-1",
          name: "NVIDIA App Game Ready \u9A71\u52A8\u4E0B\u8F7D\u7F13\u5B58\uFF08grd\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Game Ready \u9A71\u52A8\u4E0B\u8F7D\u5305\u53CA post-processing \u89E3\u538B\u7F13\u5B58\uFF1B\u5B89\u88C5\u5B8C\u6210\u540E\u53EA\u662F\u5B89\u88C5\u5305\u6B8B\u7559\uFF0C\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u7684\u9A71\u52A8\u3002",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/UpdateFramework/ota-artifacts/grd",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "nvidia_driver_cache-2",
          name: "NVIDIA App Studio \u9A71\u52A8\u4E0B\u8F7D\u7F13\u5B58\uFF08crd\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Studio\uFF08Creator Ready\uFF09\u9A71\u52A8\u4E0B\u8F7D\u5305\u53CA\u89E3\u538B\u7F13\u5B58\uFF1B\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u7684\u9A71\u52A8\u3002",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/UpdateFramework/ota-artifacts/crd",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "nvidia_driver_cache-3",
          name: "NVIDIA App \u5E94\u7528\u66F4\u65B0\u5305\u7F13\u5B58\uFF08nvapp\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "NVIDIA App \u81EA\u8EAB\u5347\u7EA7\u5305\u7F13\u5B58\uFF1B\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u7684 NVIDIA App \u4E0E\u9A71\u52A8\u3002",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/UpdateFramework/ota-artifacts/nvapp",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "nvidia_driver_cache-4",
          name: "GeForce Experience \u65E7\u7248\u9A71\u52A8\u4E0B\u8F7D\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u65E7\u7248 GeForce Experience \u7684\u9A71\u52A8\u5B89\u88C5\u5305\u4E0B\u8F7D\u76EE\u5F55\uFF08%PROGRAMDATA%/NVIDIA Corporation/Downloader\uFF09\uFF1B\u5347\u7EA7\u5230 NVIDIA App \u540E\u53EF\u80FD\u4ECD\u6709\u65E7\u5B89\u88C5\u5305\u6B8B\u7559\u3002",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/NVIDIA Corporation/Downloader",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "nvidia_driver_cache-5",
          name: "NVIDIA App \u66F4\u65B0/\u8FD0\u884C\u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          note: "NVIDIA App \u65E5\u5FD7\uFF08%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/Logs\uFF09\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\uFF0C\u53EF\u8DF3\u8FC7\u3002",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/NVIDIA Corporation/NVIDIA App/Logs",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "nvidia_driver_cache-6",
          name: "NVIDIA \u65E7\u7248\u72EC\u7ACB\u5B89\u88C5\u5305\u89E3\u538B\u6B8B\u7559\uFF08C:\\NVIDIA\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u65E7\u7248 NVIDIA \u72EC\u7ACB\u5B89\u88C5\u7A0B\u5E8F\u9ED8\u8BA4\u628A DisplayDriver \u7B49\u5B89\u88C5\u5305\u89E3\u538B\u5230 %SYSTEMDRIVE%/NVIDIA\uFF1B\u5B89\u88C5\u5B8C\u6210\u540E\u53EA\u662F\u5B89\u88C5\u5305\u6B8B\u7559\uFF0C\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u9A71\u52A8\u3002\u786E\u8BA4\u65E0\u5B89\u88C5\u7A0B\u5E8F\u8FD0\u884C\u65F6\u6E05\u7406\u3002",
          target: {
            type: "clear_dir",
            path: "%SYSTEMDRIVE%/NVIDIA",
            skipIfInUse: true,
            requiresAdmin: true
          }
        }
      ]
    },
    {
      key: "amd_driver_cache",
      label: "AMD \u9A71\u52A8\u5B89\u88C5\u6B8B\u7559",
      risk: "caution",
      categoryId: "system",
      note: "AMD \u663E\u5361/\u82AF\u7247\u7EC4\u9A71\u52A8\u5B89\u88C5\u7A0B\u5E8F\u901A\u5E38\u4F1A\u628A\u5B89\u88C5\u5305\u89E3\u538B\u5230 %SYSTEMDRIVE%/AMD\uFF08C:\\AMD\uFF09\uFF1B\u5B89\u88C5\u5B8C\u6210\u5E76\u91CD\u542F\u786E\u8BA4\u7A33\u5B9A\u540E\uFF0C\u8BE5\u76EE\u5F55\u53EA\u662F\u5B89\u88C5\u5305/\u89E3\u538B\u7F13\u5B58\u6B8B\u7559\uFF0C\u53EF\u91CA\u653E\u6570 GB\u3002\u5DF2\u5B89\u88C5\u9A71\u52A8\u4F4D\u4E8E Windows DriverStore \u4E0E Program Files\uFF0C\u4E0D\u5728\u8BE5\u76EE\u5F55\uFF1B\u6E05\u7406\u524D\u8BF7\u786E\u8BA4 AMD \u5B89\u88C5\u7A0B\u5E8F\u672A\u8FD0\u884C\u3001\u8FD1\u671F\u4E0D\u9700\u8981\u56DE\u6EDA\u540C\u4E00\u7248\u672C\u3002",
      rules: [
        {
          id: "amd_driver_cache-1",
          name: "AMD \u9A71\u52A8\u5B89\u88C5\u5305\u89E3\u538B\u6B8B\u7559\uFF08C:\\AMD\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 C:\\AMD \u4E0B\u7684\u89E3\u538B\u5B89\u88C5\u5305/\u65E5\u5FD7/\u4E34\u65F6\u5B89\u88C5\u6587\u4EF6\uFF1B\u4E0D\u89E6\u78B0 C:\\Windows\\System32\\DriverStore \u6216\u5DF2\u5B89\u88C5\u7684 AMD \u8F6F\u4EF6\u3002",
          target: {
            type: "clear_dir",
            path: "%SYSTEMDRIVE%/AMD",
            skipIfInUse: true,
            requiresAdmin: true
          }
        }
      ]
    },
    {
      key: "ai_tool_caches",
      label: "AI \u5DE5\u5177\u7F13\u5B58\uFF08WorkBuddy/\u8C46\u5305/Trae/Claude/Cursor \u7B49\uFF09",
      risk: "caution",
      categoryId: "apps",
      note: "\u8986\u76D6 WorkBuddy\u3001CodeBuddy\u3001\u8C46\u5305\u684C\u9762\u7AEF\u3001Trae\u3001Claude Desktop\u3001Cursor\u3001Windsurf \u7B49\u70ED\u95E8 AI \u5DE5\u5177\u7684 Chromium/Electron \u7F13\u5B58\u3001\u65E5\u5FD7\u3001traces\u3001Crashpad \u4E0E\u6269\u5C55\u4E0B\u8F7D\u7F13\u5B58\u3002\u53EA\u6E05\u53EF\u518D\u751F\u7F13\u5B58/\u65E5\u5FD7\u76EE\u5F55\uFF1B\u7EDD\u4E0D\u89E6\u78B0 .workbuddy/.codebuddy/.claude/.cursor \u4E0B\u4F1A\u8BDD\u3001\u5DE5\u4F5C\u7A7A\u95F4\u3001\u767B\u5F55\u6001\u3001\u6280\u80FD\u3001\u8BB0\u5FC6\u3001\u914D\u7F6E\u548C\u6570\u636E\u5E93\uFF0C\u4E5F\u4E0D\u89E6\u78B0\u8C46\u5305 User Data \u4E0B\u7684 Network/Cookies/Local Storage/IndexedDB/DoubaoStorage \u7B49\u7528\u6237\u6570\u636E\uFF1B\u6E05\u7406\u524D\u8BF7\u5B8C\u5168\u9000\u51FA\u76F8\u5E94\u5BA2\u6237\u7AEF\u3002\u65E5\u5FD7\u4E0E traces \u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\uFF0C\u9ED8\u8BA4\u4E0D\u52FE\u9009\u3002",
      rules: [
        {
          id: "ai_tool_caches-1",
          name: "WorkBuddy \u7528\u6237\u6570\u636E\u65E5\u5FD7\uFF08.workbuddy/logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 .workbuddy/logs\uFF1B\u540C\u76EE\u5F55\u7684 projects\u3001workspace\u3001sessions\u3001auth\u3001skills\u3001memory\u3001binaries \u4E0E workbuddy.db \u5747\u4E0D\u89E6\u78B0\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.workbuddy/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-2",
          name: "WorkBuddy \u6267\u884C\u8F68\u8FF9\uFF08.workbuddy/traces\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406\u6267\u884C\u8F68\u8FF9 traces\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\uFF0C\u540C\u76EE\u5F55\u7684\u4F1A\u8BDD\u4E0E\u5DE5\u4F5C\u533A\u6570\u636E\u4E0D\u89E6\u78B0\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.workbuddy/traces",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-3",
          name: "WorkBuddy \u8FD0\u884C\u7F13\u5B58\uFF08.workbuddy/cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406\u53EF\u518D\u751F\u7684 cache \u76EE\u5F55\uFF1B\u4E0D\u6E05\u7406 .workbuddy \u6839\u76EE\u5F55\u3001projects\u3001workspace\u3001sessions \u6216\u767B\u5F55\u6001\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.workbuddy/cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-4",
          name: "WorkBuddy \u7A0B\u5E8F\u65E5\u5FD7\uFF08LocalAppData/WorkBuddy/logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "WorkBuddy \u5BA2\u6237\u7AEF\u65E5\u5FD7\u76EE\u5F55\uFF1B\u6E05\u7406\u524D\u8BF7\u5B8C\u5168\u9000\u51FA WorkBuddy\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/WorkBuddy/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-5",
          name: "WorkBuddy \u7A0B\u5E8F\u7F13\u5B58\uFF08LocalAppData/WorkBuddy/Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "WorkBuddy \u5BA2\u6237\u7AEF\u53EF\u518D\u751F\u7684 Chromium/\u66F4\u65B0\u7F13\u5B58\uFF1B\u4E0D\u5F71\u54CD\u5DE5\u4F5C\u7A7A\u95F4\u6587\u4EF6\u4E0E\u8D26\u53F7\u767B\u5F55\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/WorkBuddy/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-6",
          name: "CodeBuddy IDE \u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "CodeBuddy IDE \u65E5\u5FD7\u76EE\u5F55\uFF08%APPDATA%/CodeBuddy/logs\uFF09\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/CodeBuddy/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-7",
          name: "CodeBuddy IDE \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 Cache \u7F13\u5B58\u76EE\u5F55\uFF1B\u4E0D\u89E6\u78B0 User/globalStorage\u3001\u5386\u53F2\u8BB0\u5F55\u3001\u914D\u7F6E\u4E0E\u63D2\u4EF6\u6570\u636E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/CodeBuddy/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-8",
          name: "CodeBuddy IDE Code Cache",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "V8 \u7F16\u8BD1\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u6269\u5C55\u4E0E\u8BBE\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/CodeBuddy/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-9",
          name: "CodeBuddy IDE CachedData",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u5DF2\u89E3\u538B\u7684\u6269\u5C55/\u8FD0\u884C\u6570\u636E\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u6269\u5C55\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/CodeBuddy/CachedData",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-10",
          name: "CodeBuddy IDE \u6269\u5C55\u5B89\u88C5\u5305\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u6269\u5C55 VSIX \u4E0B\u8F7D\u7F13\u5B58\uFF1B\u5DF2\u5B89\u88C5\u6269\u5C55\u4E0D\u53D7\u5F71\u54CD\uFF0C\u9700\u8981\u65F6\u91CD\u65B0\u4E0B\u8F7D\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/CodeBuddy/CachedExtensionVSIXs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-11",
          name: "CodeBuddy CLI \u65E5\u5FD7\uFF08.codebuddy/logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 CodeBuddy CLI \u7684 logs\uFF1B\u4E0D\u89E6\u78B0 ~/.codebuddy \u4E0B\u7684 projects\u3001settings\u3001plugins\u3001memories \u4E0E history.jsonl\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.codebuddy/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-12",
          name: "CodeBuddy CLI \u6267\u884C\u8F68\u8FF9\uFF08.codebuddy/traces\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 traces\uFF1BCodeBuddy \u5B98\u65B9 cleanup \u4E5F\u4F1A\u6E05\u7406\u8FC7\u671F traces\uFF0C\u4FDD\u7559\u4F1A\u8BDD\u4E0E\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.codebuddy/traces",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-13",
          name: "CodeBuddy CLI \u8BCA\u65AD\u6570\u636E\uFF08.codebuddy/diagnostics\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 diagnostics \u8BCA\u65AD\u6570\u636E\uFF1B\u4E0D\u89E6\u78B0\u4F1A\u8BDD\u8BB0\u5F55\u4E0E\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.codebuddy/diagnostics",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-14",
          name: "CodeBuddy CLI \u7F13\u5B58\uFF08.codebuddy/cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406\u53EF\u518D\u751F\u7684 cache \u76EE\u5F55\uFF1B\u4E0D\u6E05\u7406 ~/.codebuddy \u6839\u76EE\u5F55\u3001\u9879\u76EE\u72B6\u6001\u3001\u63D2\u4EF6\u6216\u8BB0\u5FC6\u3002",
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.codebuddy/cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-15",
          name: "\u8C46\u5305\u684C\u9762\u7AEF HTTP \u7F13\u5B58\uFF08Default/Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 %LOCALAPPDATA%/Doubao/User Data/Default/Cache\uFF1B\u4E0D\u89E6\u78B0\u540C\u76EE\u5F55\u7684 Network\u3001Cookies\u3001Local Storage\u3001Session Storage\u3001IndexedDB\u3001DoubaoStorage\u3001Local Extension Settings \u7B49\u7528\u6237\u6570\u636E\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Default/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-16",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u4EE3\u7801\u7F13\u5B58\uFF08Default/Code Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "V8 \u811A\u672C\u7F16\u8BD1\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u767B\u5F55\u6001\u3001\u4F1A\u8BDD\u6216\u8BBE\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Default/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-17",
          name: "\u8C46\u5305\u684C\u9762\u7AEF GPU \u7F13\u5B58\uFF08Default/GPUCache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Electron GPU \u8FDB\u7A0B\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u9996\u6B21\u91CD\u5F00\u9875\u9762\u53EF\u80FD\u7A0D\u6162\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Default/GPUCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-18",
          name: "\u8C46\u5305\u684C\u9762\u7AEF Dawn \u56FE\u5F62\u7F13\u5B58\uFF08Default/DawnGraphiteCache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Chromium Dawn/Graphite \u56FE\u5F62\u7740\u8272\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Default/DawnGraphiteCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-19",
          name: "\u8C46\u5305\u684C\u9762\u7AEF WebGPU \u7F13\u5B58\uFF08Default/DawnWebGPUCache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Chromium WebGPU \u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Default/DawnWebGPUCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-20",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u7740\u8272\u5668\u7F13\u5B58\uFF08ShaderCache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "User Data \u9876\u5C42 ShaderCache\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u804A\u5929\u8BB0\u5F55\u4E0E\u767B\u5F55\u6001\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/ShaderCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-21",
          name: "\u8C46\u5305\u684C\u9762\u7AEF GrShaderCache",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Chromium GrShaderCache\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/GrShaderCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-22",
          name: "\u8C46\u5305\u684C\u9762\u7AEF GraphiteDawnCache",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Chromium GraphiteDawnCache\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/GraphiteDawnCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-23",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u5D29\u6E83\u8F6C\u50A8\uFF08Crashpad\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Crashpad \u5D29\u6E83\u8F6C\u50A8\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\uFF0C\u9ED8\u8BA4\u4E0D\u52FE\u9009\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Crashpad",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-24",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u672C\u5730\u8F68\u8FF9\uFF08Local Traces\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u672C\u5730\u8BCA\u65AD\u8F68\u8FF9\u76EE\u5F55\uFF0C\u53EF\u6E05\u7406\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/Local Traces",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-25",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u7EC4\u4EF6\u6269\u5C55\u7F13\u5B58\uFF08component_crx_cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Chromium \u7EC4\u4EF6 CRX \u4E0B\u8F7D\u7F13\u5B58\uFF0C\u53EF\u91CD\u65B0\u4E0B\u8F7D\uFF1B\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u7EC4\u4EF6\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/component_crx_cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-26",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u6269\u5C55\u5B89\u88C5\u5305\u7F13\u5B58\uFF08extensions_crx_cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Chromium \u6269\u5C55 CRX \u4E0B\u8F7D\u7F13\u5B58\uFF0C\u53EF\u91CD\u65B0\u4E0B\u8F7D\uFF1B\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u6269\u5C55\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/extensions_crx_cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-27",
          name: "\u8C46\u5305\u684C\u9762\u7AEF gecko_cache",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u8C46\u5305\u5BA2\u6237\u7AEF gecko_cache \u7F13\u5B58\u76EE\u5F55\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/gecko_cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-28",
          name: "\u8C46\u5305\u684C\u9762\u7AEF\u66F4\u65B0\u4E0B\u8F7D\u7F13\u5B58\uFF08update_data\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u8C46\u5305\u5BA2\u6237\u7AEF\u66F4\u65B0\u4E0B\u8F7D\u7F13\u5B58\uFF1B\u6E05\u7406\u524D\u8BF7\u9000\u51FA\u8C46\u5305\uFF0C\u4E14\u4E0D\u8981\u5728\u81EA\u52A8\u66F4\u65B0\u8FDB\u884C\u4E2D\u6E05\u7406\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Doubao/User Data/update_data",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-29",
          name: "Trae IDE \u65E5\u5FD7\uFF08%APPDATA%/Trae/Logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 Trae \u56FD\u9645\u7248 Logs \u65E5\u5FD7\uFF1B\u4E0D\u89E6\u78B0 ModularData/ai-agent/snapshot\uFF08\u4F1A\u8BDD\u5FEB\u7167\uFF09\u3001\u6570\u636E\u5E93\u3001User/globalStorage \u4E0E\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Trae/Logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-30",
          name: "Trae CN \u65E5\u5FD7\uFF08%APPDATA%/Trae CN/Logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "TRAE \u5B98\u65B9\u652F\u6301\u786E\u8BA4 Logs \u53EF\u6E05\u7406\uFF08\u53EF\u5360\u6570 GB\uFF09\uFF1B\u4E0D\u89E6\u78B0 ModularData/ai-agent/snapshot\u3001database.db \u4E0E\u7528\u6237\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Trae CN/Logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-31",
          name: "Claude Desktop \u7F13\u5B58\uFF08%APPDATA%/Claude/Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406\u4F20\u7EDF\u5B89\u88C5\u7684 Electron Cache\uFF1B\u4E0D\u89E6\u78B0 claude_desktop_config.json\u3001Extensions\u3001Cowork \u4F1A\u8BDD\u3001local-agent-mode-sessions\u3001claude-code-sessions \u4E0E\u767B\u5F55\u6570\u636E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Claude/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-32",
          name: "Claude Desktop \u4EE3\u7801\u7F13\u5B58\uFF08%APPDATA%/Claude/Code Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Electron V8 \u4EE3\u7801\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u8D26\u53F7\u4E0E\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Claude/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-33",
          name: "Claude Desktop GPU \u7F13\u5B58\uFF08%APPDATA%/Claude/GPUCache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Electron GPU \u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Claude/GPUCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-34",
          name: "Claude Desktop \u65E5\u5FD7\uFF08%APPDATA%/Claude/logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u5E94\u7528\u65E5\u5FD7\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u5305\u542B MCP \u9519\u8BEF\uFF0C\u9ED8\u8BA4\u4E0D\u52FE\u9009\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Claude/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-35",
          name: "Claude Desktop MSIX \u7F13\u5B58\uFF08LocalCache Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Microsoft Store/MSIX \u5B89\u88C5\u7684 Claude \u4F7F\u7528\u5305\u865A\u62DF\u5316\u8DEF\u5F84\uFF1B\u4EC5\u6E05\u7406 LocalCache/Roaming/Claude/Cache\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-36",
          name: "Claude Desktop MSIX \u4EE3\u7801\u7F13\u5B58\uFF08LocalCache Code Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "MSIX \u5B89\u88C5\u7684 Claude Electron \u4EE3\u7801\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-37",
          name: "Claude Desktop MSIX GPU \u7F13\u5B58\uFF08LocalCache GPUCache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "MSIX \u5B89\u88C5\u7684 Claude Electron GPU \u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude/GPUCache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-38",
          name: "Claude Desktop MSIX \u65E5\u5FD7\uFF08LocalCache logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "MSIX \u5B89\u88C5\u7684 Claude \u65E5\u5FD7\u76EE\u5F55\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\u3002",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Roaming/Claude/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-39",
          name: "Cursor \u7F13\u5B58\uFF08%APPDATA%/Cursor/Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 Cursor \u7684 Cache\uFF1B\u4E0D\u89E6\u78B0 User/globalStorage\u3001workspaceStorage\uFF08\u4F1A\u8BDD/\u5DE5\u4F5C\u533A\u6570\u636E\u5E93\uFF09\u3001History\u3001Backups\u3001.cursor \u9879\u76EE\u6570\u636E\u4E0E\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Cursor/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-40",
          name: "Cursor \u4EE3\u7801\u7F13\u5B58\uFF08%APPDATA%/Cursor/Code Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "VS Code \u884D\u751F IDE \u7684 V8 \u4EE3\u7801\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Cursor/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-41",
          name: "Cursor CachedData",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Cursor \u7684\u6269\u5C55/\u8FD0\u884C\u6570\u636E\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u5DF2\u5B89\u88C5\u6269\u5C55\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Cursor/CachedData",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-42",
          name: "Cursor \u65E5\u5FD7\uFF08%APPDATA%/Cursor/logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Cursor \u6309\u542F\u52A8\u65F6\u95F4\u751F\u6210\u7684\u65E5\u5FD7\u76EE\u5F55\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Cursor/logs",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-43",
          name: "Windsurf \u7F13\u5B58\uFF08%APPDATA%/Windsurf/Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "\u4EC5\u6E05\u7406 Windsurf \u7684 Cache\uFF1B\u4E0D\u89E6\u78B0 User \u8BBE\u7F6E\u3001globalStorage\u3001Workspaces\u3001\u4F1A\u8BDD\u5386\u53F2\u4E0E\u6269\u5C55\u76EE\u5F55\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Windsurf/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-44",
          name: "Windsurf \u4EE3\u7801\u7F13\u5B58\uFF08Code Cache\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Electron/VS Code \u884D\u751F IDE \u7684 V8 \u4EE3\u7801\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Windsurf/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-45",
          name: "Windsurf CachedData",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Windsurf \u7684\u8FD0\u884C\u6570\u636E\u7F13\u5B58\uFF0C\u53EF\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u5F71\u54CD\u6269\u5C55\u914D\u7F6E\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Windsurf/CachedData",
            skipIfInUse: true
          }
        },
        {
          id: "ai_tool_caches-46",
          name: "Windsurf \u65E5\u5FD7\uFF08%APPDATA%/Windsurf/logs\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          note: "Windsurf \u4E3B\u65E5\u5FD7\u76EE\u5F55\uFF08main.log / renderer.log \u7B49\uFF09\uFF1B\u6392\u969C\u65F6\u53EF\u80FD\u6709\u7528\u3002",
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Windsurf/logs",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "web_cache",
      label: "\u6D4F\u89C8\u5668/\u7F51\u9875\u7F13\u5B58",
      risk: "safe",
      categoryId: "browser",
      rules: [
        {
          id: "web_cache-1",
          name: "Edge \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-2",
          name: "Edge \u4EE3\u7801\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Code Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-3",
          name: "Steam \u7F51\u9875\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Steam/htmlcache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-4",
          name: "INetCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/INetCache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-5",
          name: "Edge \u7EC4\u4EF6\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Edge/User Data/component_crx_cache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-6",
          name: "Edge \u6269\u5C55\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Edge/User Data/extensions_crx_cache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-7",
          name: "Edge \u7740\u8272\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Edge/User Data/GrShaderCache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-8",
          name: "Edge \u5E38\u9A7B\u7740\u8272\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Edge/User Data/ShaderCache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-9",
          name: "Edge GPU \u6301\u4E45\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Edge/User Data/GPUPersistentCache",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-10",
          name: "Edge GPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/GPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-11",
          name: "Edge Dawn \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/DawnGraphiteCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-12",
          name: "Edge WebGPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/DawnWebGPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-13",
          name: "Chrome \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-14",
          name: "Chrome \u4EE3\u7801\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Code Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-15",
          name: "Chrome GPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/GPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-16",
          name: "Chrome Dawn \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/DawnGraphiteCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-17",
          name: "Chrome WebGPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/DawnWebGPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-18",
          name: "Firefox \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/cache2",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-19",
          name: "Brave \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/BraveSoftware/Brave-Browser/User Data",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-20",
          name: "Brave GPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/BraveSoftware/Brave-Browser/User Data",
            pattern: "*/GPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-21",
          name: "Vivaldi \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Vivaldi/User Data",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-22",
          name: "Vivaldi GPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Vivaldi/User Data",
            pattern: "*/GPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-23",
          name: "Opera \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Opera Software/Opera Stable",
            pattern: "Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-24",
          name: "Opera GPU \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Opera Software/Opera Stable",
            pattern: "GPUCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-25",
          name: "Edge Service Worker \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Service Worker/CacheStorage",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-26",
          name: "Chrome Service Worker \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Service Worker/CacheStorage",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-27",
          name: "Edge DawnCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/DawnCache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "web_cache-28",
          name: "Chrome DawnCache",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/DawnCache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          name: "QQ \u6D4F\u89C8\u5668\u7F13\u5B58",
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Tencent/QQBrowser/User Data",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 web_cache/QQ \u6D4F\u89C8\u5668\u7F13\u5B58\uFF1B\u4EC5\u6E05 profile \u4E0B Cache \u5B50\u76EE\u5F55",
          id: "web_cache-29",
          category: "web_cache",
          categoryLabel: "\u6D4F\u89C8\u5668/\u7F51\u9875\u7F13\u5B58",
          categoryId: "browser",
          source: "imported",
          version: 1
        },
        {
          name: "QQ \u6D4F\u89C8\u5668\u4EE3\u7801\u7F13\u5B58",
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Tencent/QQBrowser/User Data",
            pattern: "*/Code Cache",
            action: "clear",
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 web_cache/QQ \u6D4F\u89C8\u5668\u4EE3\u7801\u7F13\u5B58\uFF1BJS \u5B57\u8282\u7801\u7F13\u5B58\uFF0C\u53EF\u91CD\u5EFA",
          id: "web_cache-30",
          category: "web_cache",
          categoryLabel: "\u6D4F\u89C8\u5668/\u7F51\u9875\u7F13\u5B58",
          categoryId: "browser",
          source: "imported",
          version: 1
        },
        {
          name: "\u641C\u72D7\u6D4F\u89C8\u5668\u7F13\u5B58",
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/SogouExplorer/WebCache",
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 web_cache/\u641C\u72D7\u6D4F\u89C8\u5668\u7F13\u5B58\uFF1B\u4EC5 WebCache \u76EE\u5F55",
          id: "web_cache-31",
          category: "web_cache",
          categoryLabel: "\u6D4F\u89C8\u5668/\u7F51\u9875\u7F13\u5B58",
          categoryId: "browser",
          source: "imported",
          version: 1
        }
      ]
    },
    {
      key: "wechat_cache",
      label: "\u5FAE\u4FE1\u8FD0\u884C\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      note: "\u672C\u673A\u4E3A\u5FAE\u4FE1 4.x\uFF08Weixin\uFF09\uFF1A\u804A\u5929\u8BB0\u5F55\u7B49\u6570\u636E\u5728\u6570\u636E\u76EE\u5F55\uFF08\u5982 D:/WeixinShuju\uFF0C\u542B xwechat_files\uFF09\uFF0C\u672C\u5DE5\u5177\u7EDD\u4E0D\u89E6\u78B0\uFF1B\u6B64\u5904\u53EA\u6E05\u7406 %APPDATA%/Tencent/xwechat \u4E0B\u7684\u8FD0\u884C\u7F13\u5B58\uFF08\u7F51\u7EDC\u7F13\u5B58\u3001\u65E5\u5FD7\u3001\u5D29\u6E83\u62A5\u544A\u3001\u5347\u7EA7\u5305\u3001\u5C0F\u7A0B\u5E8F\u7F13\u5B58\u4E0E\u63D2\u4EF6\u6A21\u5757\uFF09\uFF0C\u5747\u4E3A\u53EF\u91CD\u5EFA\u5185\u5BB9\u3002\u8BF7\u5728\u5FAE\u4FE1\u9000\u51FA\u540E\u6E05\u7406\uFF1B\u804A\u5929\u6570\u636E\u8BF7\u7528\u5FAE\u4FE1\u300C\u8BBE\u7F6E \u2192 \u5B58\u50A8\u7A7A\u95F4\u300D\u6E05\u7406\u3002xplugin/plugins\uFF08\u63D2\u4EF6\u6A21\u5757\uFF09\u4E0E radium\uFF08\u5C0F\u7A0B\u5E8F\u5BB9\u5668\u7F13\u5B58\uFF09\u6E05\u7406\u540E\u5FAE\u4FE1\u4F1A\u6309\u9700\u91CD\u65B0\u4E0B\u8F7D/\u91CD\u5EFA\uFF1B\u8FD9\u4E9B\u76EE\u6807\u88AB\u5FAE\u4FE1\u8FDB\u7A0B\u5360\u7528\u65F6\u4F1A\u81EA\u52A8\u8DF3\u8FC7\uFF08skip_if_in_use\uFF09\u3002\u5FAE\u4FE1 3.x \u6570\u636E\u76EE\u5F55\uFF08Documents/WeChat Files\uFF09\u5DF2\u4ECE\u89C4\u5219\u4E2D\u79FB\u9664\uFF0C\u4E0D\u518D\u5217\u5165\u6E05\u7406\u8303\u56F4\u3002",
      rules: [
        {
          id: "wechat_cache-1",
          name: "\u5FAE\u4FE1 4.x \u5347\u7EA7\u5305\u7F13\u5B58\uFF08update\uFF09",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Tencent/xwechat/update",
              "%APPDATA%/Tencent/xwechat/update_1"
            ],
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-2",
          name: "\u5FAE\u4FE1 4.x \u8FD0\u884C\u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Tencent/xwechat/log",
              "%APPDATA%/Tencent/xwechat/logs"
            ],
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-3",
          name: "\u5FAE\u4FE1 4.x \u5D29\u6E83\u62A5\u544A",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Tencent/xwechat/crashinfo",
              "%APPDATA%/Tencent/xwechat/crash"
            ],
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-4",
          name: "\u5FAE\u4FE1 4.x \u7F51\u7EDC\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Tencent/xwechat/net",
              "%APPDATA%/Tencent/xwechat/net_1"
            ],
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-5",
          name: "\u5FAE\u4FE1 4.x \u7F51\u7EDC\u7F13\u5B58(\u5176\u5B83\u5B9E\u4F8B)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Tencent/xwechat",
            pattern: "net_*",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-6",
          name: "\u5FAE\u4FE1 4.x \u63D2\u4EF6\u6A21\u5757\uFF08\u6309\u9700\u91CD\u4E0B\uFF09",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Tencent/xwechat/xplugin/plugins",
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-7",
          name: "\u5FAE\u4FE1\u5C0F\u7A0B\u5E8F\u5BB9\u5668\u7F51\u9875\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            bases: [
              "%APPDATA%/Tencent/xwechat/radium",
              "%APPDATA%/Tencent/xwechat/radium/cache"
            ],
            pattern: "web",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-8",
          name: "\u5FAE\u4FE1\u5C0F\u7A0B\u5E8F\u5305\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Tencent/xwechat/radium/users",
            pattern: "*/applet",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-9",
          name: "\u5FAE\u4FE1\u5C0F\u7A0B\u5E8F xworker \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Tencent/xwechat/radium/users",
            pattern: "*/xworker",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-10",
          name: "\u5FAE\u4FE1\u5C0F\u7A0B\u5E8F udr \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Tencent/xwechat/radium/users",
            pattern: "*/udr",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-11",
          name: "\u5C0F\u7A0B\u5E8F\u5BB9\u5668 Cache \u76EE\u5F55",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            bases: [
              "%APPDATA%/Tencent/xwechat/radium/users",
              "%APPDATA%/Tencent/xwechat/applet"
            ],
            pattern: "*/Cache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-12",
          name: "\u5FAE\u4FE1\u63D2\u4EF6\u4E0B\u8F7D\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Tencent/xwechat/xplugin/download",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-13",
          name: "\u5FAE\u4FE1\u5185\u7F6E\u6D4F\u89C8\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Tencent/xwechat",
            pattern: "cef_cache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-14",
          name: "\u5FAE\u4FE1\u7EC4\u4EF6\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Tencent/xwechat",
            pattern: "*/Cache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-15",
          name: "\u5FAE\u4FE1 3.x \u65E5\u5FD7\uFF08\u82E5\u5B58\u5728\uFF09",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Tencent/WeChat/Logs",
            skipIfInUse: true
          }
        },
        {
          id: "wechat_cache-16",
          name: "\u5FAE\u4FE1 3.x \u4E34\u65F6\u6587\u4EF6\uFF08\u82E5\u5B58\u5728\uFF09",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Tencent/WeChat/Temp",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "office_caches",
      label: "\u529E\u516C\u8F6F\u4EF6\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      note: "Microsoft Office \u548C WPS \u7684\u672C\u5730\u540C\u6B65\u7F13\u5B58\u3001\u4E34\u65F6\u6587\u4EF6\uFF0C\u5220\u9664\u540E\u8F6F\u4EF6\u4F1A\u81EA\u52A8\u91CD\u5EFA\uFF0C\u4E0D\u5F71\u54CD\u6587\u6863\u5185\u5BB9\u3002",
      rules: [
        {
          id: "office_caches-1",
          name: "Office \u6587\u6863\u540C\u6B65\u7F13\u5B58\uFF08OneDrive/SharePoint\uFF09",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Office/16.0/OfficeFileCache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "office_caches-2",
          name: "Office \u667A\u80FD\u67E5\u627E\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Office/16.0/SmartLookupCache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "office_caches-3",
          name: "WPS \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Kingsoft/wps/cache",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "media_caches",
      label: "\u591A\u5A92\u4F53\u8BBE\u8BA1\u8F6F\u4EF6\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      note: "Adobe Premiere Pro / After Effects \u7B49\u8F6F\u4EF6\u7684\u5A92\u4F53\u7F13\u5B58\uFF08\u5CF0\u503C\u3001\u9884\u89C8\uFF09\uFF0C\u53EF\u5B89\u5168\u5220\u9664\u5E76\u81EA\u52A8\u91CD\u5EFA\u3002",
      rules: [
        {
          id: "media_caches-1",
          name: "Adobe \u5A92\u4F53\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Adobe/Common/Media Cache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "media_caches-2",
          name: "Adobe \u5A92\u4F53\u7F13\u5B58\u6587\u4EF6",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Adobe/Common/Media Cache Files",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "comm_caches",
      label: "\u901A\u4FE1\u5DE5\u5177\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      note: "Zoom\u3001Discord\u3001Telegram \u7B49\u901A\u4FE1\u5E94\u7528\u7684\u4E34\u65F6\u7F13\u5B58\uFF0C\u53EF\u5B89\u5168\u6E05\u7406\u3002",
      rules: [
        {
          id: "comm_caches-1",
          name: "Zoom \u4F1A\u8BAE\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Zoom/cache",
            skipIfInUse: true
          }
        },
        {
          id: "comm_caches-2",
          name: "Discord \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/discord/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "comm_caches-3",
          name: "Discord \u4EE3\u7801\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/discord/Code Cache",
            skipIfInUse: true
          }
        },
        {
          id: "comm_caches-4",
          name: "Telegram \u66F4\u65B0\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Telegram Desktop/tupdates",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          name: "Slack \u7F13\u5B58",
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Slack/Cache",
              "%APPDATA%/Slack/Code Cache",
              "%APPDATA%/Slack/GPUCache"
            ],
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 comm_caches/Slack \u7F13\u5B58\uFF1BElectron Cache/Code Cache/GPUCache",
          id: "comm_caches-5",
          category: "comm_caches",
          categoryLabel: "\u901A\u4FE1\u5DE5\u5177\u7F13\u5B58",
          categoryId: "apps",
          source: "imported",
          version: 1
        },
        {
          name: "Microsoft Teams \u7F13\u5B58",
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Microsoft/Teams/Cache",
              "%APPDATA%/Microsoft/Teams/Code Cache",
              "%APPDATA%/Microsoft/Teams/GPUCache",
              "%LOCALAPPDATA%/Microsoft/Teams/Cache",
              "%LOCALAPPDATA%/Microsoft/Teams/Code Cache",
              "%LOCALAPPDATA%/Microsoft/Teams/GPUCache"
            ],
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 comm_caches/Microsoft Teams \u7F13\u5B58\uFF1B\u4EC5 Electron \u7F13\u5B58\u5B50\u76EE\u5F55",
          id: "comm_caches-6",
          category: "comm_caches",
          categoryLabel: "\u901A\u4FE1\u5DE5\u5177\u7F13\u5B58",
          categoryId: "apps",
          source: "imported",
          version: 1
        },
        {
          name: "\u98DE\u4E66/Lark \u7F13\u5B58",
          target: {
            type: "clear_dir",
            paths: [
              "%LOCALAPPDATA%/feishu/cache",
              "%LOCALAPPDATA%/Lark/cache"
            ],
            skipIfInUse: true
          },
          risk: "safe",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 comm_caches/\u98DE\u4E66/Lark \u7F13\u5B58\uFF1B\u4E0D\u542B\u7528\u6237\u804A\u5929\u6570\u636E\u76EE\u5F55",
          id: "comm_caches-7",
          category: "comm_caches",
          categoryLabel: "\u901A\u4FE1\u5DE5\u5177\u7F13\u5B58",
          categoryId: "apps",
          source: "imported",
          version: 1
        }
      ]
    },
    {
      key: "game_caches",
      label: "\u6E38\u620F\u5E73\u53F0\u7F13\u5B58",
      risk: "caution",
      categoryId: "apps",
      rules: [
        {
          id: "game_caches-1",
          name: "\u5B8C\u7F8E\u4E16\u754C\u66F4\u65B0\u5305\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/perfectworldarena-updater/pending",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-2",
          name: "\u5B8C\u7F8E\u4E16\u754C\u66F4\u65B0\u5B89\u88C5\u5305\u6B8B\u7559",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/perfectworldarena-updater",
            pattern: "installer*.exe",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-3",
          name: "Steam \u5E94\u7528\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Steam/appcache",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-4",
          name: "Steam \u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Steam/logs",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-5",
          name: "Steam \u7F51\u9875\u7F13\u5B58\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Steam/htmlcache",
            pattern: "*.log",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-6",
          name: "Steam \u7740\u8272\u5668\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "find_dirs",
            bases: [
              "%PROGRAMFILES(X86)%/Steam/steamapps",
              "%PROGRAMFILES%/Steam/steamapps",
              "D:/Steam/steamapps",
              "E:/Steam/steamapps",
              "D:/Program Files (x86)/Steam/steamapps",
              "E:/Program Files/Steam/steamapps"
            ],
            names: [
              "shadercache"
            ],
            action: "clear",
            skipIfInUse: true,
            maxDepth: 3
          }
        },
        {
          id: "game_caches-7",
          name: "Epic \u542F\u52A8\u5668\u7F51\u9875\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/EpicGamesLauncher/Saved/webcache",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-8",
          name: "Battle.net \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Battle.net/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-9",
          name: "GOG Galaxy \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/GOG.com/Galaxy/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "game_caches-10",
          name: "Riot \u5BA2\u6237\u7AEF\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Riot Games/Riot Client/Cache",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "game_runtime_cache",
      label: "\u6E38\u620F\u8FD0\u884C\u65F6\u7F13\u5B58",
      risk: "caution",
      categoryId: "apps",
      rules: [
        {
          id: "game_runtime_cache-1",
          name: "\u65E0\u754F\u5951\u7EA6\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/VALORANT/Saved/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "game_runtime_cache-2",
          name: "\u65E0\u754F\u5951\u7EA6\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/VALORANT/Saved/Logs",
            skipIfInUse: true
          }
        },
        {
          id: "game_runtime_cache-3",
          name: "\u4E09\u89D2\u6D32\u884C\u52A8\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/DeltaForce/Saved/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "game_runtime_cache-4",
          name: "Unreal Engine \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/UnrealEngine/Common/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "game_runtime_cache-5",
          name: "CS:GO \u7F13\u5B58\uFF08\u53EF\u80FD\u542B\u914D\u7F6E\uFF0C\u8BF7\u786E\u8BA4\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Counter-Strike Global Offensive",
            skipIfInUse: true
          }
        },
        {
          id: "game_runtime_cache-6",
          name: "\u5E38\u89C1\u6E38\u620F Cache \u76EE\u5F55",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%",
            pattern: "*/Saved/Cache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "live_stream_cache",
      label: "\u76F4\u64AD\u4F34\u4FA3/\u7535\u7ADE\u5E73\u53F0\u7F13\u5B58",
      risk: "caution",
      categoryId: "apps",
      note: "\u6296\u97F3\u76F4\u64AD\u4F34\u4FA3\uFF08webcast_mate\uFF09\u4E0E\u5B8C\u7F8E\u4E16\u754C\u7ADE\u6280\u5E73\u53F0\uFF08Wmpvp / perfectworldarena\uFF09\u7684\u7F51\u9875\u5206\u533A\u7F13\u5B58\u4E0E\u8FD0\u884C\u65E5\u5FD7\uFF0C\u5747\u57FA\u4E8E Chromium\uFF0C\u53EF\u5B89\u5168\u91CD\u5EFA\u3002\u8BF7\u5728\u5BF9\u5E94\u5E94\u7528\u9000\u51FA\u540E\u6E05\u7406\u3002",
      rules: [
        {
          id: "live_stream_cache-1",
          name: "\u5B8C\u7F8E\u4E16\u754C\u7ADE\u6280\u5E73\u53F0\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/perfectworldarena/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-2",
          name: "\u5B8C\u7F8E\u4E16\u754C\u7ADE\u6280\u5E73\u53F0\u7F51\u9875\u5206\u533A\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/perfectworldarena",
            pattern: "Partitions",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-3",
          name: "\u5B8C\u7F8E\u4E16\u754C\u7ADE\u6280\u5E73\u53F0\u7F13\u5B58(\u517C\u5BB9)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/perfectworldarena",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-4",
          name: "Wmpvp \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Wmpvp/cache",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-5",
          name: "Wmpvp \u8FD0\u884C\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Wmpvp/Log",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-6",
          name: "\u76F4\u64AD\u4F34\u4FA3\u7F51\u9875\u5206\u533A\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/webcast_mate/Partitions",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-7",
          name: "\u76F4\u64AD\u4F34\u4FA3 WebStore \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/webcast_mate/WBStore",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-8",
          name: "\u76F4\u64AD\u4F34\u4FA3\u7EC4\u4EF6\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/webcast_mate",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "live_stream_cache-9",
          name: "\u76F4\u64AD\u4F34\u4FA3\u8FD0\u884C\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/webcast_mate/logs",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "dev_caches",
      label: "\u5F00\u53D1\u5DE5\u5177\u7F13\u5B58",
      risk: "caution",
      categoryId: "dev",
      rules: [
        {
          id: "dev_caches-1",
          name: "pnpm \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/pnpm-cache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-2",
          name: "pnpm store",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/pnpm/store",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-3",
          name: "D \u76D8 pnpm store",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "D:/.pnpm-store",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-7",
          name: "pip \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/pip/cache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-8",
          name: "npm npx \u5B89\u88C5\u76EE\u5F55\uFF08\u6B63\u5728\u8FD0\u884C\u7684 npx/AI \u5DE5\u5177\u4F1A\u88AB\u7834\u574F\uFF0C\u5360\u7528\u65F6\u81EA\u52A8\u8DF3\u8FC7\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/npm-cache/_npx",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-9",
          name: "npm \u5185\u5BB9\u5BFB\u5740\u7F13\u5B58(_cacache)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/npm-cache/_cacache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-10",
          name: "npm \u8C03\u8BD5\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/npm-cache/_logs",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-11",
          name: "npm npx \u7F13\u5B58(Roaming)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/npm-cache/_npx",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-12",
          name: "corepack \u5305\u7BA1\u7406\u5668\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/node/corepack",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-13",
          name: "uv \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/uv/cache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-14",
          name: "yarn \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Yarn/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-15",
          name: "Go \u6784\u5EFA\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/go-build",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-16",
          name: "Go \u6A21\u5757\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "~/go/pkg/mod/cache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-17",
          name: "cargo \u4F9D\u8D56\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "~/.cargo/registry",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-18",
          name: "Gradle \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "~/.gradle/caches",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-19",
          name: "NuGet \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/NuGet/v3-cache",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-20",
          name: "WinGet \u4E34\u65F6\u5B89\u88C5\u5305",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%TEMP%/WinGet",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-22",
          name: "Electron \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/electron/Cache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-23",
          name: "Docker \u6784\u5EFA\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.docker/cache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-24",
          name: "VS Code \u65E7\u7248\u672C\u5B89\u88C5\u5305\u6B8B\u7559",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Code/CachedData",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-25",
          name: "VS Code \u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Code/logs",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-26",
          name: "VS Code \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Code/Cache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-27",
          name: "Android SDK \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.android/cache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-28",
          name: "Maven \u672C\u5730\u4ED3\u5E93",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/.m2/repository",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-29",
          name: "Unity \u7F16\u8F91\u5668\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Unity/Editor/Cache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-30",
          name: "JetBrains IDE \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/JetBrains",
            pattern: "*/cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-31",
          name: "JetBrains IDE \u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/JetBrains",
            pattern: "*/log",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-32",
          name: "Visual Studio \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/VisualStudio",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-33",
          name: "VS Common \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/VSCommon",
            pattern: "*/cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "dev_caches-34",
          name: "VS \u7EC4\u4EF6\u6A21\u578B\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/VisualStudio",
            pattern: "*/ComponentModelCache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "downloads",
      label: "\u4E0B\u8F7D/\u65E7\u6587\u4EF6",
      risk: "risky",
      categoryId: "disk",
      rules: [
        {
          id: "downloads-1",
          name: "\u4E0B\u8F7D\u7684\u5927/\u65E7\u6587\u4EF6",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "files_by_rule",
            base: "~/Downloads",
            olderThanDays: 180,
            minSizeMb: 100,
            readonly: true
          }
        },
        {
          id: "downloads-2",
          name: "\u4E0B\u8F7D\u7684\u5B89\u88C5\u5305(.exe)",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "~/Downloads",
            pattern: "*.exe",
            olderThanDays: 30,
            minSizeMb: 1,
            readonly: true
          }
        },
        {
          id: "downloads-3",
          name: "\u4E0B\u8F7D\u7684\u5B89\u88C5\u5305(.msi)",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "~/Downloads",
            pattern: "*.msi",
            olderThanDays: 30,
            minSizeMb: 1,
            readonly: true
          }
        }
      ]
    },
    {
      key: "system_admin",
      label: "\u7CFB\u7EDF\u6DF1\u5EA6\u6E05\u7406(\u9700\u7BA1\u7406\u5458)",
      risk: "caution",
      categoryId: "system",
      rules: [
        {
          id: "system_admin-1",
          name: "Windows \u66F4\u65B0\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/SoftwareDistribution/Download",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-2",
          name: "\u9884\u8BFB\u53D6(Prefetch)\uFF08\u6E05\u7406\u540E\u9996\u6B21\u542F\u52A8/\u5E38\u7528\u7A0B\u5E8F\u53EF\u80FD\u53D8\u6162\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Prefetch",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-3",
          name: "\u7CFB\u7EDF\u4E34\u65F6\u6587\u4EF6(Windows\\Temp)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Temp",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-4",
          name: "\u7CFB\u7EDF\u670D\u52A1\u4E34\u65F6\u6587\u4EF6(Windows\\SystemTemp\uFF0C24H2 \u65B0\u589E)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/SystemTemp",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-8",
          name: "Windows \u66F4\u65B0\u8BCA\u65AD\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/WindowsUpdate",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-10",
          name: "Windows \u4E8B\u4EF6\u65E5\u5FD7(evtx\uFF0C\u4EC5 30 \u5929\u4EE5\u4E0A\u4E14\u672A\u88AB\u670D\u52A1\u5360\u7528)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/System32/winevt/Logs",
            pattern: "*.evtx",
            deepOnly: true,
            skipIfInUse: true,
            olderThanDays: 30,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-12",
          name: "\u7CFB\u7EDF\u5D29\u6E83\u8F6C\u50A8",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/Minidump",
            pattern: "*.dmp",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-13",
          name: "Live \u5185\u6838\u62A5\u544A",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/LiveKernelReports",
            pattern: "**/*.dmp",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-14",
          name: ".NET \u539F\u751F\u6620\u50CF\u7F13\u5B58(\u53EF\u91CD\u5EFA)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%WINDIR%/assembly",
            pattern: "NativeImages_*",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-15",
          name: "Windows \u4F20\u9012\u4F18\u5316(P2P)\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%SYSTEMDRIVE%/ProgramData/DeliveryOptimization",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-16",
          name: "CBS \u7EC4\u4EF6\u670D\u52A1\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/CBS",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_admin-17",
          name: "Windows \u641C\u7D22\u7D22\u5F15\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Search/Data/Applications/Windows/Projects",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          name: "\u8BBE\u5907\u5143\u6570\u636E\u7F13\u5B58",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/DeviceMetadataCache",
            skipIfInUse: true,
            requiresAdmin: true
          },
          risk: "caution",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 system_admin/\u8BBE\u5907\u5143\u6570\u636E\u7F13\u5B58\uFF1B\u53EF\u91CD\u5EFA\uFF1B\u9700\u7BA1\u7406\u5458",
          id: "system_admin-18",
          category: "system_admin",
          categoryLabel: "\u7CFB\u7EDF\u6DF1\u5EA6\u6E05\u7406(\u9700\u7BA1\u7406\u5458)",
          categoryId: "system",
          source: "imported",
          version: 1
        }
      ]
    },
    {
      key: "system_logs",
      label: "\u7CFB\u7EDF\u65E5\u5FD7\u4E0E\u8BCA\u65AD\u6B8B\u7559",
      risk: "caution",
      categoryId: "system",
      note: "\u98CE\u9669\u7B49\u7EA7\u6309 PC-Cleaner v0.9.19 \u6821\u6B63\uFF1A\u7CFB\u7EDF\u65E5\u5FD7/\u8BCA\u65AD\u6B8B\u7559\u4E3A moderate \u4E14\u9700\u8981\u7BA1\u7406\u5458\uFF1B\u539F\u8FC1\u79FB\u8BEF\u6807 safe\u3002",
      rules: [
        {
          id: "system_logs-1",
          name: "DISM \u90E8\u7F72\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/DISM",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-2",
          name: "CBS \u7EC4\u4EF6\u670D\u52A1\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/CBS",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-3",
          name: "Windows \u66F4\u65B0\u4FEE\u590D\u65E5\u5FD7(waasmedic)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/waasmedic",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-4",
          name: "\u6A21\u5757\u5B89\u88C5\u65E5\u5FD7(MoSetup)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/MoSetup",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-5",
          name: "\u7CFB\u7EDF\u5B8C\u6574\u6027\u8BCA\u65AD\u65E5\u5FD7(SIH)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/SIH",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-6",
          name: "Windows \u66F4\u65B0\u8BCA\u65AD\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/WindowsUpdate",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-7",
          name: "\u7F51\u7EDC\u5B89\u88C5\u65E5\u5FD7(NetSetup)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Logs/NetSetup",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-8",
          name: "Windows \u6839\u76EE\u5F55\u65E5\u5FD7\u6587\u4EF6",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/Logs",
            pattern: "*.log",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-9",
          name: "Windows \u6839\u76EE\u5F55\u8DDF\u8E2A\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/Logs",
            pattern: "*.etl",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-10",
          name: "\u7CFB\u7EDF LogFiles \u8BCA\u65AD\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%WINDIR%/System32/LogFiles",
            pattern: "*",
            action: "clear",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-11",
          name: "\u9A71\u52A8\u5B89\u88C5\u65E5\u5FD7(setupapi)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/INF",
            pattern: "setupapi.*.log",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-12",
          name: "\u9A71\u52A8\u5B89\u88C5\u65E5\u5FD7(setupact)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/INF",
            pattern: "setupact.log",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-13",
          name: "\u9A71\u52A8\u5B89\u88C5\u9519\u8BEF\u65E5\u5FD7(setuperr)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/INF",
            pattern: "setuperr.log",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-17",
          name: "\u66F4\u65B0\u7F16\u6392\u670D\u52A1\u65E5\u5FD7(USOShared)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/USOShared/Logs",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-18",
          name: "\u66F4\u65B0\u72B6\u6001\u5B58\u50A8(USOPrivate)\uFF08\u6E05\u7A7A\u540E Windows \u66F4\u65B0\u5386\u53F2/\u7F16\u6392\u72B6\u6001\u91CD\u7F6E\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/USOPrivate/UpdateStore",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-19",
          name: "\u4F20\u9012\u4F18\u5316(P2P)\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/DeliveryOptimization/Cache",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-20",
          name: "\u4F20\u9012\u4F18\u5316\u7F13\u5B58(\u517C\u5BB9\u8DEF\u5F84)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%PROGRAMDATA%/Microsoft/Windows/DeliveryOptimization",
            pattern: "Cache",
            action: "clear",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-22",
          name: "\u5B89\u88C5\u7A0B\u5E8F\u65E5\u5FD7(Panther)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Panther",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-23",
          name: "\u5B89\u88C5\u7A0B\u5E8F\u65E5\u5FD7\u6587\u4EF6",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/Panther",
            pattern: "*.log",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-24",
          name: "Windows \u8C03\u8BD5\u8F93\u51FA\u76EE\u5F55",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/debug",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-25",
          name: "\u5B89\u5168\u5BA1\u8BA1\u65E5\u5FD7(security/logs)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/security/logs",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-26",
          name: "\u4E8B\u4EF6\u65E5\u5FD7\u5F52\u6863(\u53EF\u91CD\u5EFA)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/System32",
            pattern: "winevt/Logs/Archive-*.evtx",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-27",
          name: "\u7CFB\u7EDF\u6570\u636E\u7F13\u5B58(SystemData)\uFF08\u5546\u5E97/\u7CFB\u7EDF\u5E94\u7528\u72B6\u6001\uFF0C\u6E05\u7A7A\u540E\u4E2A\u522B\u5E94\u7528\u53EF\u80FD\u9700\u91CD\u7F6E\uFF09",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/SystemData",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "system_logs-28",
          name: "\u8BBE\u7F6E\u540C\u6B65\u7F13\u5B58(SettingSync)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/SettingSync",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          name: "\u4F20\u9012\u4F18\u5316\u8DDF\u8E2A\u65E5\u5FD7",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/DeliveryOptimization/Logs",
            skipIfInUse: true,
            requiresAdmin: true
          },
          risk: "caution",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 system_logs/\u4F20\u9012\u4F18\u5316\u8DDF\u8E2A\u65E5\u5FD7\uFF1B\u4EC5\u65E5\u5FD7\u76EE\u5F55\uFF1B\u9700\u7BA1\u7406\u5458",
          id: "system_logs-29",
          category: "system_logs",
          categoryLabel: "\u7CFB\u7EDF\u65E5\u5FD7\u4E0E\u8BCA\u65AD\u6B8B\u7559",
          categoryId: "system",
          source: "imported",
          version: 1
        }
      ]
    },
    {
      key: "windows_old",
      label: "\u65E7\u7248 Windows \u6B8B\u7559",
      risk: "risky",
      categoryId: "system",
      note: "Windows.old \u662F\u56DE\u6EDA\u5230\u4E0A\u4E00\u4E2A Windows \u7248\u672C\u7684\u552F\u4E00\u9014\u5F84\uFF0C\u5220\u9664\u4E0D\u53EF\u6062\u590D\u3002\u5EFA\u8BAE\u4F18\u5148\u4F7F\u7528\u300C\u8BBE\u7F6E \u2192 \u7CFB\u7EDF \u2192 \u5B58\u50A8 \u2192 \u4E34\u65F6\u6587\u4EF6 \u2192 \u4EE5\u524D\u7684 Windows \u5B89\u88C5\u300D\u6216 cleanmgr \u5904\u7406\uFF1B\u672C\u89C4\u5219\u4EC5\u5728\u4F60\u786E\u8BA4\u4E0D\u518D\u9700\u8981\u56DE\u6EDA\u65F6\u4F7F\u7528\u3002",
      rules: [
        {
          id: "windows_old-1",
          name: "Windows.old \u6B8B\u7559\uFF08\u4E0D\u53EF\u6062\u590D\uFF0C\u5EFA\u8BAE\u4F18\u5148\u7528 \u8BBE\u7F6E\u2192\u7CFB\u7EDF\u2192\u5B58\u50A8\uFF09",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "delete_dir",
            path: "%SYSTEMDRIVE%/Windows.old",
            requiresAdmin: true,
            readonly: true
          }
        }
      ]
    },
    {
      key: "browser_privacy",
      label: "\u6D4F\u89C8\u5668\u9690\u79C1\u6570\u636E(\u9AD8\u98CE\u9669)",
      risk: "risky",
      categoryId: "privacy",
      rules: [
        {
          id: "browser_privacy-1",
          name: "Edge Cookie",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Cookies",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-2",
          name: "Edge Cookie(\u65B0\u7248\u8DEF\u5F84)",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Network/Cookies",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-3",
          name: "Edge \u6D4F\u89C8\u5386\u53F2",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/History",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-4",
          name: "Chrome Cookie",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Cookies",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-5",
          name: "Chrome Cookie(\u65B0\u7248\u8DEF\u5F84)",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Network/Cookies",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-6",
          name: "Chrome \u6D4F\u89C8\u5386\u53F2",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/History",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-7",
          name: "Firefox Cookie",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/cookies.sqlite",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-8",
          name: "Firefox \u6D4F\u89C8\u5386\u53F2",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/places.sqlite",
            skipIfInUse: true
          }
        },
        {
          id: "browser_privacy-9",
          name: "Firefox \u5386\u53F2\u56FE\u6807",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/favicons.sqlite",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "browser_data",
      label: "\u6D4F\u89C8\u5668\u7AD9\u70B9\u6570\u636E(\u9AD8\u98CE\u9669)",
      risk: "risky",
      categoryId: "privacy",
      note: "BleachBit \u7684 Edge/Chrome \u7AD9\u70B9\u6570\u636E\uFF1ADOM(\u672C\u5730)\u5B58\u50A8\u3001\u8868\u5355\u5386\u53F2\u3001\u767B\u5F55\u5BC6\u7801\u3001\u641C\u7D22\u5F15\u64CE\u3001\u4F1A\u8BDD\u3001\u7AD9\u70B9\u504F\u597D\u4E0E\u540C\u6B65\u6570\u636E\u3002**\u5220\u9664\u8FD9\u4E9B\u4F1A\u9000\u51FA\u767B\u5F55\u5E76\u91CD\u7F6E\u7AD9\u70B9\u8BBE\u7F6E\uFF0C\u9ED8\u8BA4\u9690\u85CF\uFF0C\u8BF7\u8C28\u614E\u5F00\u542F\u3002** \u6E05\u7406\u524D\u8BF7\u9000\u51FA\u5BF9\u5E94\u6D4F\u89C8\u5668\u3002",
      rules: [
        {
          id: "browser_data-1",
          name: "Edge DOM/\u672C\u5730\u5B58\u50A8",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Local Storage",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-2",
          name: "Edge \u4F1A\u8BDD\u5B58\u50A8",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Session Storage",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-3",
          name: "Edge \u4F1A\u8BDD",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Sessions",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-4",
          name: "Edge \u540C\u6B65\u6570\u636E\uFF08\u6E05\u7A7A\u540E\u9700\u91CD\u65B0\u767B\u5F55\u5E76\u5168\u91CF\u91CD\u65B0\u540C\u6B65\uFF09",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Edge/User Data/Sync Data",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-5",
          name: "Edge \u8868\u5355\u8BB0\u5F55/\u641C\u7D22\u5F15\u64CE",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Web Data",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-6",
          name: "Edge \u767B\u5F55\u5BC6\u7801",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Login Data",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-7",
          name: "Edge \u8D26\u6237\u767B\u5F55\u6570\u636E",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Login Data For Account",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-8",
          name: "Edge \u7AD9\u70B9\u504F\u597D/\u9ED8\u8BA4\u641C\u7D22\u5F15\u64CE",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Preferences",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-9",
          name: "Edge \u5F53\u524D\u4F1A\u8BDD",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Current Session",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-10",
          name: "Edge \u5F53\u524D\u6807\u7B7E\u9875",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Current Tabs",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-11",
          name: "Chrome DOM/\u672C\u5730\u5B58\u50A8",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Local Storage",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-12",
          name: "Chrome \u4F1A\u8BDD\u5B58\u50A8",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Session Storage",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-13",
          name: "Chrome \u4F1A\u8BDD",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Sessions",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-14",
          name: "Chrome \u540C\u6B65\u6570\u636E\uFF08\u6E05\u7A7A\u540E\u9700\u91CD\u65B0\u767B\u5F55\u5E76\u5168\u91CF\u91CD\u65B0\u540C\u6B65\uFF09",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Google/Chrome/User Data/Sync Data",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-15",
          name: "Chrome \u8868\u5355\u8BB0\u5F55/\u641C\u7D22\u5F15\u64CE",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Web Data",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-16",
          name: "Chrome \u767B\u5F55\u5BC6\u7801",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Login Data",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-17",
          name: "Chrome \u8D26\u6237\u767B\u5F55\u6570\u636E",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Login Data For Account",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-18",
          name: "Chrome \u7AD9\u70B9\u504F\u597D/\u9ED8\u8BA4\u641C\u7D22\u5F15\u64CE",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Preferences",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-19",
          name: "Chrome \u5F53\u524D\u4F1A\u8BDD",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Current Session",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-20",
          name: "Chrome \u5F53\u524D\u6807\u7B7E\u9875",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Current Tabs",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-21",
          name: "Firefox \u8868\u5355\u5386\u53F2",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/formhistory.sqlite",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-22",
          name: "Firefox \u767B\u5F55\u5BC6\u7801",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/logins.json",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-23",
          name: "Firefox \u7AD9\u70B9\u504F\u597D",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/content-prefs.sqlite",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-24",
          name: "Firefox \u7AD9\u70B9\u6743\u9650",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/permissions.sqlite",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-25",
          name: "Firefox \u641C\u7D22\u5F15\u64CE",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/search.json.mozlz4",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-26",
          name: "Firefox \u4F1A\u8BDD\u5907\u4EFD",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/sessionstore-backups",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "browser_data-27",
          name: "Firefox \u4F1A\u8BDD",
          risk: "risky",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%APPDATA%/Mozilla/Firefox/Profiles",
            pattern: "*/sessionstore.jsonlz4",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "database_compact",
      label: "\u6D4F\u89C8\u5668\u6570\u636E\u5E93\u538B\u7F29",
      risk: "caution",
      categoryId: "browser",
      note: "\u98CE\u9669\u7B49\u7EA7\u6309 PC-Cleaner v0.9.19 \u6821\u6B63\uFF1A\u6570\u636E\u5E93\u538B\u7F29\u4E3A moderate\uFF08VACUUM \u4E0D\u5220\u6570\u636E\uFF0C\u4F46\u4F1A\u4E34\u65F6\u5360\u7528\u78C1\u76D8\uFF09\u3002",
      rules: [
        {
          id: "database_compact-1",
          name: "Edge \u5386\u53F2\u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/History"
          }
        },
        {
          id: "database_compact-2",
          name: "Edge \u8868\u5355\u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Web Data"
          }
        },
        {
          id: "database_compact-3",
          name: "Edge \u767B\u5F55\u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Login Data"
          }
        },
        {
          id: "database_compact-4",
          name: "Edge Cookie \u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Cookies"
          }
        },
        {
          id: "database_compact-5",
          name: "Edge Cookie \u5E93\u538B\u7F29(\u65B0\u7248)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Microsoft/Edge/User Data",
            pattern: "*/Network/Cookies"
          }
        },
        {
          id: "database_compact-6",
          name: "Chrome \u5386\u53F2\u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/History"
          }
        },
        {
          id: "database_compact-7",
          name: "Chrome \u8868\u5355\u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Web Data"
          }
        },
        {
          id: "database_compact-8",
          name: "Chrome \u767B\u5F55\u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Login Data"
          }
        },
        {
          id: "database_compact-9",
          name: "Chrome Cookie \u5E93\u538B\u7F29",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Cookies"
          }
        },
        {
          id: "database_compact-10",
          name: "Chrome Cookie \u5E93\u538B\u7F29(\u65B0\u7248)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "compact_db",
            base: "%LOCALAPPDATA%/Google/Chrome/User Data",
            pattern: "*/Network/Cookies"
          }
        }
      ]
    },
    {
      key: "webview2_caches",
      label: "WebView2 \u5D4C\u5165\u5F0F\u6D4F\u89C8\u5668\u7F13\u5B58",
      risk: "caution",
      categoryId: "browser",
      note: "Windows Store/UWP \u5E94\u7528\u3001\u7CFB\u7EDF\u7EC4\u4EF6\uFF08\u5982 Windows \u5E94\u7528\u3001Office\u3001\u7167\u7247\u7B49\uFF09\u5185\u5D4C\u7684 WebView2 \u4F1A\u628A\u7F51\u9875/GPU/\u7740\u8272\u5668\u7F13\u5B58\u4E0E\u7EC4\u4EF6\u5305\u5199\u5165\u5404\u81EA\u5B89\u88C5\u76EE\u5F55\u3002\u5220\u9664\u540E\u81EA\u52A8\u91CD\u5EFA\uFF1B\u4E0D\u542B Cookie \u4E0E\u767B\u5F55\u72B6\u6001\u7B49\u7AD9\u70B9\u6570\u636E\u3002\u8BF7\u5173\u95ED\u76F8\u5173\u5E94\u7528\u540E\u6E05\u7406\u3002",
      rules: [
        {
          id: "webview2_caches-1",
          name: "WebView2 \u56FE\u5F62\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/GrShaderCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-2",
          name: "WebView2 GPU \u6301\u4E45\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/GPUPersistentCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-3",
          name: "WebView2 \u7740\u8272\u5668\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/ShaderCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-4",
          name: "WebView2 Dawn \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/GraphiteDawnCache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-5",
          name: "WebView2 \u7EC4\u4EF6\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/component_crx_cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-6",
          name: "WebView2 \u6269\u5C55\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/extensions_crx_cache",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-7",
          name: "Windows \u5546\u5E97\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Packages/Microsoft.WindowsStore_8wekyb3d8bbwe/LocalCache",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "webview2_caches-8",
          name: "WebView2 \u5D29\u6E83\u8F6C\u50A8",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/LocalState/EBWebView/Crashpad",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "hidden_installer_backups",
      label: "\u9690\u853D\u7684\u5B89\u88C5\u5305/\u5347\u7EA7\u6B8B\u7559",
      risk: "caution",
      categoryId: "system",
      note: "\u4EC5\u4FDD\u7559 Windows \u5927\u7248\u672C\u5347\u7EA7\u6B8B\u7559\uFF08$Windows.~BT / $Windows.~WS\uFF09\u3002\u26A0 \u5DF2\u79FB\u9664 MSI Package Cache \u4E0E WinSxS \u5B50\u76EE\u5F55\uFF1APackage Cache \u5220\u9664\u4F1A\u7834\u574F\u8F6F\u4EF6\u7684\u4FEE\u590D/\u5378\u8F7D\uFF08\u4E0D\u53EF\u6062\u590D\uFF09\uFF0CWinSxS \u53EA\u80FD\u7531 DISM \u5904\u7406\uFF08DISM /Online /Cleanup-Image /StartComponentCleanup\uFF09\uFF0C\u672C\u5DE5\u5177\u4E0D\u518D\u89E6\u78B0\u5B83\u4EEC\u3002",
      rules: [
        {
          id: "hidden_installer_backups-1",
          name: "Windows \u5927\u7248\u672C\u5347\u7EA7\u6B8B\u7559(Windows.~BT)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%SYSTEMDRIVE%/$Windows.~BT",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "hidden_installer_backups-2",
          name: "Windows \u66F4\u65B0\u670D\u52A1\u6B8B\u7559(Windows.~WS)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%SYSTEMDRIVE%/$Windows.~WS",
            skipIfInUse: true,
            requiresAdmin: true
          }
        }
      ]
    },
    {
      key: "recycle_and_diagnostics",
      label: "\u56DE\u6536\u7AD9\u4E0E\u8BCA\u65AD\u65E5\u5FD7(ETL)",
      risk: "caution",
      categoryId: "system",
      note: "ETL \u8BCA\u65AD\u8DDF\u8E2A\u65E5\u5FD7\u4E0E WinSAT \u6027\u80FD\u8BC4\u4F30\u7F13\u5B58\uFF08\u53EF\u80FD\u9AD8\u8FBE\u6570 GB\uFF09\u3002\u26A0 \u56DE\u6536\u7AD9\u4E0D\u518D\u7528\u300C\u5220\u6587\u4EF6\u300D\u65B9\u5F0F\u5904\u7406\uFF1A$Recycle.Bin \u5C5E\u53D7\u4FDD\u62A4\u8DEF\u5F84\uFF0C\u4E14\u9010\u76EE\u5F55\u5220\u9664\u65E0\u6CD5\u6B63\u786E\u5904\u7406\u5176\u5B83\u7528\u6237/\u591A\u5206\u533A\u56DE\u6536\u7AD9\uFF0C\u8BF7\u7528 --clean recycle_bin \u8D70\u7CFB\u7EDF API \u6E05\u7A7A\u3002",
      rules: [
        {
          id: "recycle_and_diagnostics-1",
          name: "Windows \u8BCA\u65AD\u8DDF\u8E2A\u65E5\u5FD7(ETL)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Diagnosis/ETLLogs",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "recycle_and_diagnostics-3",
          name: "WinSAT \u6027\u80FD\u8BC4\u4F30\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%/Performance/WinSAT",
            skipIfInUse: true,
            requiresAdmin: true
          }
        }
      ]
    },
    {
      key: "cloud_app_hidden",
      label: "\u4E91\u76D8\u4E0E\u5546\u5E97\u5E94\u7528\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      note: "OneDrive \u672C\u5730\u7F13\u5B58\u3001Windows Store \u5E94\u7528\u4E34\u65F6\u6587\u4EF6\u3002\u5220\u9664\u540E\u4E91\u76D8\u4F1A\u91CD\u65B0\u540C\u6B65\uFF0C\u5546\u5E97\u5E94\u7528\u4F1A\u81EA\u52A8\u91CD\u5EFA\u3002",
      rules: [
        {
          id: "cloud_app_hidden-1",
          name: "OneDrive \u672C\u5730\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/OneDrive/cache",
            skipIfInUse: true
          }
        },
        {
          id: "cloud_app_hidden-2",
          name: "OneDrive \u6587\u4EF6\u6388\u6743\u7F13\u5B58\uFF08\u6E05\u7A7A\u540E\u9700\u91CD\u65B0\u767B\u5F55 OneDrive\uFF09",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/OneDrive/FileCoAuth",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "cloud_app_hidden-3",
          name: "Windows Store \u5E94\u7528\u72B6\u6001\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/AppRepository/State",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "cloud_app_hidden-4",
          name: "UWP\u5E94\u7528\u4E34\u65F6\u6587\u4EF6(AC/Temp)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/AC/Temp",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "cloud_app_hidden-5",
          name: "UWP\u5E94\u7528\u7F51\u9875\u7F13\u5B58(AC/INetCache)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/Packages",
            pattern: "*/AC/INetCache",
            action: "clear",
            deepOnly: true,
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "java_rdp_legacy",
      label: "Java/\u8FDC\u7A0B\u684C\u9762/\u5B57\u4F53\u7F13\u5B58",
      risk: "safe",
      categoryId: "system",
      note: "Java\u90E8\u7F72\u7F13\u5B58\u3001\u8FDC\u7A0B\u684C\u9762\u4F4D\u56FE\u7F13\u5B58\u3001\u7CFB\u7EDF\u5B57\u4F53\u7F13\u5B58(FNTCACHE)\u3002\u8FD9\u4E9B\u76EE\u5F55\u6781\u5176\u9690\u853D\uFF0C\u666E\u901A\u7528\u6237\u4ECE\u4E0D\u6E05\u7406\u3002v0.9.10\uFF1A\u539F\u672C\u6302\u5728 safe \u4E0B\u7684\u300C\u6587\u6863\\Remote Desktop\\Cache\u300D\u5DF2\u62C6\u5230\u72EC\u7ACB\u5206\u7C7B rdp_legacy_cache\uFF08moderate\uFF09\uFF0Csafe \u5206\u7C7B\u4E0D\u518D\u89E6\u78B0\u7528\u6237\u6587\u6863\u76EE\u5F55\u3002",
      rules: [
        {
          id: "java_rdp_legacy-1",
          name: "Java \u8FD0\u884C\u65F6\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Sun/Java/Deployment/cache",
            skipIfInUse: true
          }
        },
        {
          id: "java_rdp_legacy-2",
          name: "\u8FDC\u7A0B\u684C\u9762\u4F4D\u56FE\u7F13\u5B58(RDP)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Terminal Server Client/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "java_rdp_legacy-3",
          name: "\u7CFB\u7EDF\u5B57\u4F53\u7F13\u5B58(FontCache)",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%WINDIR%/ServiceProfiles/LocalService/AppData/Local",
            pattern: "FontCache",
            action: "clear",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "java_rdp_legacy-4",
          name: "\u7CFB\u7EDF\u5B57\u4F53\u7F13\u5B58\u65E7\u6587\u4EF6",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/ServiceProfiles/LocalService/AppData/Local",
            pattern: "FontCache*.old",
            skipIfInUse: true,
            requiresAdmin: true
          }
        }
      ]
    },
    {
      key: "rdp_legacy_cache",
      label: "\u8FDC\u7A0B\u684C\u9762\u65E7\u7248\u7F13\u5B58(\u7528\u6237\u6587\u6863)",
      risk: "caution",
      categoryId: "system",
      note: "v0.9.10 \u4ECE java_rdp_legacy \u62C6\u51FA\uFF1A\u8BE5\u76EE\u5F55\u4F4D\u4E8E\u300C\u6587\u6863\u300D\u4E4B\u4E0B\uFF0C\u867D\u7136 Windows \u53EA\u628A\u5B83\u5F53\u526A\u8D34\u677F/\u4F4D\u56FE\u7F13\u5B58\u3001Windows \u81EA\u8EAB\u4E5F\u6709\u6E05\u7406\u5165\u53E3\uFF0C\u4F46\u5B83\u7269\u7406\u4E0A\u5904\u4E8E\u7528\u6237\u6587\u6863\u76EE\u5F55\u5185\uFF08\u5386\u53F2\u4E0A\u4E5F\u66FE\u540C\u6B65\u8FC7\u5185\u5BB9\u5230 OneDrive\uFF09\u3002\u56E0\u6B64\u4E0D\u518D\u653E\u5728 risk=safe\uFF08\u4F1A\u8FDB --all\uFF09\u91CC\uFF0C\u6539\u4E3A\u72EC\u7ACB moderate \u5206\u7C7B\uFF0C\u7531\u7528\u6237\u663E\u5F0F\u9009\u62E9\u3002",
      rules: [
        {
          id: "rdp_legacy_cache-1",
          name: "\u8FDC\u7A0B\u684C\u9762\u65E7\u7248\u7F13\u5B58(\u526A\u8D34\u677F/\u4F4D\u56FE)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%/Documents/Remote Desktop/Cache",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "crash_telemetry",
      label: "\u5D29\u6E83\u4E0A\u62A5\u4E0E\u9065\u6D4B\u6570\u636E",
      risk: "caution",
      categoryId: "system",
      note: "Windows \u9519\u8BEF\u62A5\u544A(WER)\u7684\u961F\u5217\u548C\u4E34\u65F6\u5F52\u6863\uFF0C\u4EE5\u53CA\u5FAE\u8F6F\u9065\u6D4B\u6570\u636E\u3002\u4E0D\u4EC5\u9650\u4E8E.dmp\uFF0C\u5F88\u591A\u538B\u7F29\u5305\u548CXML\u957F\u671F\u5806\u79EF\u3002",
      rules: [
        {
          id: "crash_telemetry-1",
          name: "WER \u9519\u8BEF\u62A5\u544A\u5F52\u6863",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/WER/ReportArchive",
            skipIfInUse: true
          }
        },
        {
          id: "crash_telemetry-2",
          name: "WER \u9519\u8BEF\u62A5\u544A\u961F\u5217",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Microsoft/Windows/WER/ReportQueue",
            skipIfInUse: true
          }
        },
        {
          id: "crash_telemetry-3",
          name: "WER \u7CFB\u7EDF\u7EA7\u62A5\u544A\u5F52\u6863",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/WER/ReportArchive",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "crash_telemetry-4",
          name: "\u5FAE\u8F6F\u9065\u6D4B\u670D\u52A1\u5B58\u50A8",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Diagnosis/ServiceStore",
            deepOnly: true,
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "crash_telemetry-5",
          name: "WER \u4E34\u65F6\u8F6C\u50A8\u7247\u6BB5",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%TEMP%",
            pattern: "WER*.tmp",
            skipIfInUse: true
          }
        },
        {
          name: "\u7CFB\u7EDF\u7EA7 WER \u4E34\u65F6\u6587\u4EF6",
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/WER/Temp",
            skipIfInUse: true,
            requiresAdmin: true
          },
          risk: "caution",
          note: "\u6765\u6E90\uFF1APC-Cleaner v0.9.19 crash_telemetry/\u7CFB\u7EDF\u7EA7 WER \u4E34\u65F6\u6587\u4EF6\uFF1B\u4E34\u65F6\u5931\u8D25\u62A5\u544A\u6B8B\u7559\uFF1B\u9700\u7BA1\u7406\u5458",
          id: "crash_telemetry-6",
          category: "crash_telemetry",
          categoryLabel: "\u5D29\u6E83\u4E0A\u62A5\u4E0E\u9065\u6D4B\u6570\u636E",
          categoryId: "system",
          source: "imported",
          version: 1
        }
      ]
    },
    {
      key: "extreme_stealth",
      label: "\u53D8\u6001\u7EA7\u9690\u853D\u7F13\u5B58(\u7CFB\u7EDF\u8D26\u6237/\u4E0B\u8F7D\u4E2D\u65AD/\u5A92\u4F53\u5E94\u7528)",
      risk: "caution",
      categoryId: "system",
      note: "Steam/Epic \u4E2D\u65AD\u4E0B\u8F7D\u6B8B\u7559\u3001\u56FD\u5185\u4E3B\u6D41\u97F3\u89C6\u9891\u5BA2\u6237\u7AEF\u7F13\u5B58\u3001CBS/\u4E8B\u4EF6\u65E5\u5FD7\u5F52\u6863\u5927\u6587\u4EF6\u3002\u26A0 \u5DF2\u79FB\u9664 %WINDIR%/System32/config/systemprofile \u4E0B\u7684 SYSTEM \u8D26\u6237\u7F13\u5B58\uFF08\u4F4D\u4E8E\u53D7\u4FDD\u62A4\u8DEF\u5F84\u4E14\u9700 SYSTEM \u6743\u9650\uFF0C\u8BF7\u6539\u7528\u7CFB\u7EDF\u81EA\u5E26\u78C1\u76D8\u6E05\u7406\uFF09\u3002\u8BF7\u786E\u8BA4\u65E0\u8FDB\u884C\u4E2D\u7684\u4E0B\u8F7D\u4EFB\u52A1\u540E\u518D\u6267\u884C\u3002",
      rules: [
        {
          id: "extreme_stealth-1",
          name: "CBS\u7EC4\u4EF6\u670D\u52A1\u5386\u53F2\u65E5\u5FD7(\u53EF\u8D85\u5927)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_files",
            base: "%WINDIR%/Logs/CBS",
            pattern: "CbsPersist*.log",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "extreme_stealth-3",
          name: "AppRepository \u5546\u5E97\u4ED3\u5E93\u65E5\u5FD7",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%/Microsoft/Windows/AppRepository/Logs",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "extreme_stealth-4",
          name: "Steam\u4E0B\u8F7D\u4E2D\u65AD\u6B8B\u7559(downloading)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%PROGRAMFILES(X86)%/Steam/steamapps",
            pattern: "downloading",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-5",
          name: "D\u76D8Steam\u4E0B\u8F7D\u4E2D\u65AD\u6B8B\u7559",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "D:/Steam/steamapps",
            pattern: "downloading",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-6",
          name: "E\u76D8Steam\u4E0B\u8F7D\u4E2D\u65AD\u6B8B\u7559",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "E:/Steam/steamapps",
            pattern: "downloading",
            action: "clear",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-7",
          name: "\u7F51\u6613\u4E91\u97F3\u4E50\u7F13\u5B58(Cache)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Netease/CloudMusic/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-8",
          name: "\u7F51\u6613\u4E91\u97F3\u4E50\u64AD\u653E\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Netease/CloudMusic/PlayCache",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-9",
          name: "QQ\u97F3\u4E50\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/QQMusic/Cache",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-10",
          name: "QQ\u4E34\u65F6\u6587\u4EF6(Temp)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%/Tencent/QQ/Temp",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-11",
          name: "\u5FAE\u4FE1\u65E5\u5FD7(Logs)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Tencent/WeChat/Logs",
            deepOnly: true,
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-12",
          name: "\u4F18\u9177\u5BA2\u6237\u7AEF\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Youku/Client/cache",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-13",
          name: "PPTV/PPStream\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/PPStream/cache",
            skipIfInUse: true
          }
        },
        {
          id: "extreme_stealth-14",
          name: "Epic\u751F\u6210\u7F13\u5B58(Generated/Cache)",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "glob_dirs",
            base: "%LOCALAPPDATA%/EpicGamesLauncher/Generated",
            pattern: "*/Cache",
            action: "clear",
            skipIfInUse: true
          }
        }
      ]
    },
    {
      key: "usage_traces",
      label: "\u4F7F\u7528\u75D5\u8FF9",
      risk: "caution",
      categoryId: "privacy",
      rules: [
        {
          id: "usage_traces-1",
          name: "\u6700\u8FD1\u6253\u5F00\u7684\u6587\u6863",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Microsoft/Windows/Recent",
              "%LOCALAPPDATA%/Microsoft/Windows/Recent"
            ],
            skipIfInUse: true
          }
        },
        {
          id: "usage_traces-2",
          name: "\u8DF3\u8F6C\u5217\u8868\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            paths: [
              "%APPDATA%/Microsoft/Windows/Recent/AutomaticDestinations",
              "%APPDATA%/Microsoft/Windows/Recent/CustomDestinations"
            ],
            skipIfInUse: true
          }
        },
        {
          id: "usage_traces-3",
          name: "PowerShell \u547D\u4EE4\u5386\u53F2",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%/Microsoft/Windows/PowerShell/PSReadLine",
            skipIfInUse: true
          }
        }
      ]
    }
  ],
  importNotes: "broken_shortcuts \u7531 shortcuts \u63D2\u4EF6\u5B9E\u73B0\uFF1Bdev_purge \u4F9D\u8D56 <CWD> \u8BED\u4E49\uFF0C\u684C\u9762\u5DE5\u5177\u4E0D\u5BFC\u5165\uFF1B\u5176\u4F59\u89C4\u5219\u4E0E\u4E0A\u6E38 rules.json \u4E00\u81F4\u3002"
};

// packages/plugins/rule-pack/rules/extra.json
var extra_default = {
  schemaVersion: 2,
  version: 1,
  generatedFrom: "\u624B\u5DE5\u8865\u5145\uFF082026-10\uFF09",
  description: "\u5728\u57FA\u7840\u89C4\u5219\u4E0A\u8865\u5145\u7684\u5E38\u89C1\u5E94\u7528\u7F13\u5B58\u89C4\u5219",
  categories: [
    {
      key: "extra_browsers",
      label: "\u66F4\u591A\u6D4F\u89C8\u5668\u7F13\u5B58",
      risk: "safe",
      categoryId: "browser",
      rules: [
        {
          id: "extra-browser-1",
          name: "Chrome \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-2",
          name: "Edge \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-3",
          name: "Brave \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-4",
          name: "Vivaldi \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Vivaldi\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-5",
          name: "Opera \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Opera Software\\Opera Stable\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-6",
          name: "Opera GX \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Opera Software\\Opera GX Stable\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-7",
          name: "Chromium \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Chromium\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-8",
          name: "Yandex \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Yandex\\YandexBrowser\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-9",
          name: "Thorium \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Thorium\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-10",
          name: "Arc \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Packages\\TheBrowserCompany.Arc\\User Data\\Default\\Cache"
          }
        },
        {
          id: "extra-browser-11",
          name: "Firefox \u5D29\u6E83\u62A5\u544A \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Mozilla\\Firefox\\Crash Reports"
          }
        },
        {
          id: "extra-browser-12",
          name: "Firefox \u66F4\u65B0\u7F13\u5B58 \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Mozilla\\Firefox\\updates"
          }
        }
      ]
    },
    {
      key: "extra_dev",
      label: "\u66F4\u591A\u5F00\u53D1\u5DE5\u5177\u7F13\u5B58",
      risk: "safe",
      categoryId: "dev",
      rules: [
        {
          id: "extra-dev-1",
          name: "Gradle \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.gradle\\caches"
          }
        },
        {
          id: "extra-dev-2",
          name: "Maven \u4ED3\u5E93",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.m2\\repository"
          }
        },
        {
          id: "extra-dev-3",
          name: "Go \u6784\u5EFA\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\go-build"
          }
        },
        {
          id: "extra-dev-4",
          name: "Cargo \u4E0B\u8F7D\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.cargo\\registry\\cache"
          }
        },
        {
          id: "extra-dev-5",
          name: "pip \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\pip\\Cache"
          }
        },
        {
          id: "extra-dev-6",
          name: "uv \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\uv\\cache"
          }
        },
        {
          id: "extra-dev-7",
          name: "Yarn \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Yarn\\Cache"
          }
        },
        {
          id: "extra-dev-8",
          name: "Bun \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.bun\\install\\cache"
          }
        },
        {
          id: "extra-dev-9",
          name: "Deno \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\deno"
          }
        },
        {
          id: "extra-dev-10",
          name: "NuGet \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.nuget\\packages"
          }
        },
        {
          id: "extra-dev-11",
          name: "Composer \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Composer"
          }
        },
        {
          id: "extra-dev-12",
          name: "Ruby Gem \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.gem"
          }
        },
        {
          id: "extra-dev-13",
          name: "Flutter \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\flutter"
          }
        },
        {
          id: "extra-dev-14",
          name: "Unity \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Unity\\cache"
          }
        },
        {
          id: "extra-dev-15",
          name: "Unreal DDC",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\UnrealEngine\\Common\\DerivedDataCache"
          }
        },
        {
          id: "extra-dev-16",
          name: "VS Code \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Code\\Cache"
          }
        },
        {
          id: "extra-dev-17",
          name: "JetBrains \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\JetBrains"
          }
        },
        {
          id: "extra-dev-18",
          name: "Eclipse \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.eclipse"
          }
        },
        {
          id: "extra-dev-19",
          name: "Android SDK \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.android\\cache"
          }
        },
        {
          id: "extra-dev-20",
          name: "CocoaPods \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%USERPROFILE%\\.cocoapods"
          }
        }
      ]
    },
    {
      key: "extra_games",
      label: "\u66F4\u591A\u6E38\u620F\u5E73\u53F0\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      rules: [
        {
          id: "extra-game-1",
          name: "Steam \u7740\u8272\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMFILES(X86)%\\Steam\\steamapps\\shadercache"
          }
        },
        {
          id: "extra-game-2",
          name: "Steam \u4E34\u65F6\u4E0B\u8F7D",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMFILES(X86)%\\Steam\\steamapps\\temp"
          }
        },
        {
          id: "extra-game-3",
          name: "Epic Web \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\EpicGamesLauncher\\Saved\\webcache"
          }
        },
        {
          id: "extra-game-4",
          name: "Epic \u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\EpicGamesLauncher\\Saved\\Logs"
          }
        },
        {
          id: "extra-game-5",
          name: "Riot \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Riot Games\\Riot Client\\Cache"
          }
        },
        {
          id: "extra-game-6",
          name: "\u66B4\u96EA\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Blizzard Entertainment\\Battle.net\\Cache"
          }
        },
        {
          id: "extra-game-7",
          name: "GOG \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\GOG.com\\Galaxy\\webcache"
          }
        },
        {
          id: "extra-game-8",
          name: "Ubisoft \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Ubisoft Game Launcher\\cache"
          }
        },
        {
          id: "extra-game-9",
          name: "EA \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Electronic Arts\\EA Desktop\\cache"
          }
        },
        {
          id: "extra-game-10",
          name: "WeGame \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Tencent\\WeGame\\cache"
          }
        },
        {
          id: "extra-game-11",
          name: "Minecraft \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\.minecraft\\assets\\indexes"
          }
        },
        {
          id: "extra-game-12",
          name: "Roblox \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Roblox\\Downloads"
          }
        },
        {
          id: "extra-game-13",
          name: "\u6218\u7F51\u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Blizzard Entertainment\\Battle.net\\Logs"
          }
        },
        {
          id: "extra-game-14",
          name: "Steam \u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMFILES(X86)%\\Steam\\logs"
          }
        },
        {
          id: "extra-game-15",
          name: "Epic \u5D29\u6E83\u62A5\u544A",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\EpicGamesLauncher\\Saved\\Crashes"
          }
        }
      ]
    },
    {
      key: "extra_cloud",
      label: "\u4E91\u76D8\u4E0E\u540C\u6B65\u5DE5\u5177\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      rules: [
        {
          id: "extra-cloud-1",
          name: "OneDrive \u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Microsoft\\OneDrive\\logs"
          }
        },
        {
          id: "extra-cloud-2",
          name: "Dropbox \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Dropbox\\cache"
          }
        },
        {
          id: "extra-cloud-3",
          name: "Google Drive \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Google\\DriveFS"
          }
        },
        {
          id: "extra-cloud-4",
          name: "\u767E\u5EA6\u7F51\u76D8\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Baidu\\BaiduNetdisk\\cache"
          }
        },
        {
          id: "extra-cloud-5",
          name: "\u963F\u91CC\u4E91\u76D8\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Alibaba\\AliyunDrive\\cache"
          }
        },
        {
          id: "extra-cloud-6",
          name: "\u575A\u679C\u4E91\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Nutstore\\cache"
          }
        },
        {
          id: "extra-cloud-7",
          name: "\u8FC5\u96F7\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Thunder Network\\Thunder\\cache"
          }
        },
        {
          id: "extra-cloud-8",
          name: "\u5938\u514B\u7F51\u76D8\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Quark\\cache"
          }
        },
        {
          id: "extra-cloud-9",
          name: "\u5929\u7FFC\u4E91\u76D8\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\ChinaTelecom\\Cloud\\cache"
          }
        },
        {
          id: "extra-cloud-10",
          name: "\u817E\u8BAF\u5FAE\u4E91\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Tencent\\Weiyun\\cache"
          }
        },
        {
          id: "extra-cloud-11",
          name: "Box \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Box\\Box\\cache"
          }
        },
        {
          id: "extra-cloud-12",
          name: "MEGA \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Mega Limited\\MEGAsync\\cache"
          }
        },
        {
          id: "extra-cloud-13",
          name: "pCloud \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\pCloud\\cache"
          }
        },
        {
          id: "extra-cloud-14",
          name: "iCloud \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Apple Inc\\iCloud\\cache"
          }
        },
        {
          id: "extra-cloud-15",
          name: "Syncthing \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Syncthing"
          }
        }
      ]
    },
    {
      key: "extra_chat",
      label: "\u901A\u8BAF\u4E0E\u4F1A\u8BAE\u7F13\u5B58",
      risk: "caution",
      categoryId: "apps",
      rules: [
        {
          id: "extra-chat-1",
          name: "\u5FAE\u4FE1\u5C0F\u7A0B\u5E8F\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Tencent\\WeChat\\XPlugin\\Plugins"
          }
        },
        {
          id: "extra-chat-2",
          name: "QQ \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Tencent\\QQ\\cache"
          }
        },
        {
          id: "extra-chat-3",
          name: "\u9489\u9489\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\DingTalk\\cache"
          }
        },
        {
          id: "extra-chat-4",
          name: "\u98DE\u4E66\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Feishu\\cache"
          }
        },
        {
          id: "extra-chat-5",
          name: "Teams \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Microsoft\\Teams\\Cache"
          }
        },
        {
          id: "extra-chat-6",
          name: "Slack \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Slack\\Cache"
          }
        },
        {
          id: "extra-chat-7",
          name: "Discord \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\discord\\Cache"
          }
        },
        {
          id: "extra-chat-8",
          name: "Telegram \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Telegram Desktop\\tdata\\user_data\\cache"
          }
        },
        {
          id: "extra-chat-9",
          name: "WhatsApp \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\WhatsApp\\Cache"
          }
        },
        {
          id: "extra-chat-10",
          name: "Signal \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Signal\\Cache"
          }
        },
        {
          id: "extra-chat-11",
          name: "Zoom \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Zoom\\data"
          }
        },
        {
          id: "extra-chat-12",
          name: "\u817E\u8BAF\u4F1A\u8BAE\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Tencent\\WeMeet\\cache"
          }
        },
        {
          id: "extra-chat-13",
          name: "\u4F01\u4E1A\u5FAE\u4FE1\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Tencent\\WXWork\\cache"
          }
        },
        {
          id: "extra-chat-14",
          name: "LINE \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\LINE\\Cache"
          }
        },
        {
          id: "extra-chat-15",
          name: "Viber \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Viber\\Cache"
          }
        }
      ]
    },
    {
      key: "extra_media",
      label: "\u5F71\u97F3\u64AD\u653E\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      rules: [
        {
          id: "extra-media-1",
          name: "Spotify \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Spotify\\Storage"
          }
        },
        {
          id: "extra-media-2",
          name: "\u7F51\u6613\u4E91\u97F3\u4E50\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Netease\\CloudMusic\\Cache"
          }
        },
        {
          id: "extra-media-3",
          name: "QQ \u97F3\u4E50\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Tencent\\QQMusic\\cache"
          }
        },
        {
          id: "extra-media-4",
          name: "\u9177\u72D7\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Kugou\\cache"
          }
        },
        {
          id: "extra-media-5",
          name: "\u7231\u5947\u827A\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\IQIYI\\cache"
          }
        },
        {
          id: "extra-media-6",
          name: "\u817E\u8BAF\u89C6\u9891\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Tencent\\QQLive\\cache"
          }
        },
        {
          id: "extra-media-7",
          name: "\u4F18\u9177\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Youku\\cache"
          }
        },
        {
          id: "extra-media-8",
          name: "\u54D4\u54E9\u54D4\u54E9\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\bilibili\\cache"
          }
        },
        {
          id: "extra-media-9",
          name: "PotPlayer \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\PotPlayerMini64\\Cache"
          }
        },
        {
          id: "extra-media-10",
          name: "VLC \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\vlc\\cache"
          }
        },
        {
          id: "extra-media-11",
          name: "MPC-HC \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\MPC-HC\\Cache"
          }
        },
        {
          id: "extra-media-12",
          name: "Foobar \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\foobar2000\\cache"
          }
        },
        {
          id: "extra-media-13",
          name: "iTunes \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Apple Computer\\iTunes\\Cache"
          }
        },
        {
          id: "extra-media-14",
          name: "Amazon Music \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Amazon Music\\Cache"
          }
        },
        {
          id: "extra-media-15",
          name: "YouTube Music \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\YouTube Music\\Cache"
          }
        }
      ]
    },
    {
      key: "extra_office",
      label: "\u529E\u516C\u4E0E\u521B\u610F\u8F6F\u4EF6\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      rules: [
        {
          id: "extra-office-1",
          name: "Office \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Microsoft\\Office\\16.0\\OfficeFileCache"
          }
        },
        {
          id: "extra-office-2",
          name: "WPS \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Kingsoft\\office6\\cache"
          }
        },
        {
          id: "extra-office-3",
          name: "Adobe \u5A92\u4F53\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Adobe\\Common\\Media Cache Files"
          }
        },
        {
          id: "extra-office-4",
          name: "Premiere \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Adobe\\Common\\Media Cache"
          }
        },
        {
          id: "extra-office-5",
          name: "After Effects \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Adobe\\After Effects"
          }
        },
        {
          id: "extra-office-6",
          name: "Photoshop \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Adobe\\Photoshop"
          }
        },
        {
          id: "extra-office-7",
          name: "Illustrator \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Adobe\\Illustrator"
          }
        },
        {
          id: "extra-office-8",
          name: "Lightroom \u9884\u89C8",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Adobe\\Lightroom\\Caches"
          }
        },
        {
          id: "extra-office-9",
          name: "Audition \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Adobe\\Audition"
          }
        },
        {
          id: "extra-office-10",
          name: "DaVinci \u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Blackmagic Design\\DaVinci Resolve\\CacheClip"
          }
        },
        {
          id: "extra-office-11",
          name: "OBS \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\obs-studio\\crashes"
          }
        },
        {
          id: "extra-office-12",
          name: "Blender \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Blender Foundation\\Blender"
          }
        },
        {
          id: "extra-office-13",
          name: "AutoCAD \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Autodesk\\AutoCAD"
          }
        },
        {
          id: "extra-office-14",
          name: "MATLAB \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\MathWorks\\MATLAB"
          }
        },
        {
          id: "extra-office-15",
          name: "LibreOffice \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\LibreOffice\\4\\cache"
          }
        }
      ]
    },
    {
      key: "extra_tools",
      label: "\u5E38\u7528\u5DE5\u5177\u4E0E\u663E\u5361\u7F13\u5B58",
      risk: "safe",
      categoryId: "apps",
      rules: [
        {
          id: "extra-tool-1",
          name: "7-Zip \u4E34\u65F6",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%TEMP%\\7z"
          }
        },
        {
          id: "extra-tool-2",
          name: "WinRAR \u4E34\u65F6",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%TEMP%\\Rar$"
          }
        },
        {
          id: "extra-tool-3",
          name: "Everything \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Everything"
          }
        },
        {
          id: "extra-tool-4",
          name: "Notepad++ \u5907\u4EFD",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Notepad++\\backup"
          }
        },
        {
          id: "extra-tool-5",
          name: "Sublime \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%APPDATA%\\Sublime Text\\Cache"
          }
        },
        {
          id: "extra-tool-6",
          name: "GitHub Desktop \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\GitHubDesktop\\cache"
          }
        },
        {
          id: "extra-tool-7",
          name: "Node \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\node\\cache"
          }
        },
        {
          id: "extra-tool-8",
          name: "Python \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Python\\cache"
          }
        },
        {
          id: "extra-tool-9",
          name: "Java \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Sun\\Java\\Deployment\\cache"
          }
        },
        {
          id: "extra-tool-10",
          name: "Windows Terminal \u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Packages\\Microsoft.WindowsTerminal_8wekyb3d8bbwe\\LocalCache"
          }
        },
        {
          id: "extra-tool-11",
          name: "NVIDIA \u7740\u8272\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\NVIDIA\\DXCache"
          }
        },
        {
          id: "extra-tool-12",
          name: "AMD \u7740\u8272\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\AMD\\DxCache"
          }
        },
        {
          id: "extra-tool-13",
          name: "Intel \u7740\u8272\u5668\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Intel\\ShaderCache"
          }
        }
      ]
    },
    {
      key: "extra_windows",
      label: "\u66F4\u591A\u7CFB\u7EDF\u7F13\u5B58",
      risk: "safe",
      categoryId: "system",
      rules: [
        {
          id: "extra-win-1",
          name: "\u4F20\u9012\u4F18\u5316\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%\\SoftwareDistribution\\Download"
          }
        },
        {
          id: "extra-win-2",
          name: "\u9519\u8BEF\u62A5\u544A\u961F\u5217",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%\\Microsoft\\Windows\\WER\\ReportQueue"
          }
        },
        {
          id: "extra-win-3",
          name: "\u9519\u8BEF\u62A5\u544A\u5F52\u6863",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%\\Microsoft\\Windows\\WER\\ReportArchive"
          }
        },
        {
          id: "extra-win-4",
          name: "\u7F29\u7565\u56FE\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Microsoft\\Windows\\Explorer"
          }
        },
        {
          id: "extra-win-5",
          name: "\u5B57\u4F53\u7F13\u5B58",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%\\ServiceProfiles\\LocalService\\AppData\\Local\\FontCache"
          }
        },
        {
          id: "extra-win-6",
          name: "\u9884\u8BFB\u53D6\u6587\u4EF6",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%\\Prefetch",
            skipIfInUse: true,
            requiresAdmin: true
          }
        },
        {
          id: "extra-win-7",
          name: "CBS \u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%\\Logs\\CBS"
          }
        },
        {
          id: "extra-win-8",
          name: "Windows \u66F4\u65B0\u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%WINDIR%\\Logs\\WindowsUpdate"
          }
        },
        {
          id: "extra-win-9",
          name: "\u8BCA\u65AD\u65E5\u5FD7",
          risk: "safe",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%LOCALAPPDATA%\\Temp\\DiagLogs"
          }
        },
        {
          id: "extra-win-10",
          name: "\u5B89\u88C5\u7F13\u5B58",
          risk: "caution",
          source: "imported",
          version: 1,
          target: {
            type: "clear_dir",
            path: "%PROGRAMDATA%\\Package Cache"
          }
        }
      ]
    }
  ]
};

// packages/plugins/rule-pack/src/index.ts
var Config = import_schemastery.default.object({
  only: import_schemastery.default.array(import_schemastery.default.string()).default([]).description("\u53EA\u542F\u7528\u8FD9\u4E9B\u5206\u7C7B key\uFF08\u7A7A\u8868\u793A\u5168\u90E8\uFF09"),
  exclude: import_schemastery.default.array(import_schemastery.default.string()).default([]).description("\u6392\u9664\u8FD9\u4E9B\u5206\u7C7B key\uFF08\u4F18\u5148\u7EA7\u9AD8\u4E8E only\uFF09"),
  maxItemsPerCategory: import_schemastery.default.number().default(400).min(10).max(5e3).description("\u5355\u4E2A\u5206\u7C7B\u6700\u591A\u4E0A\u62A5\u7684\u6E05\u7406\u9879\u6570\u91CF"),
  maxEntriesPerDir: import_schemastery.default.number().default(2e5).min(1e3).description("\u7EDF\u8BA1\u76EE\u5F55\u4F53\u79EF\u65F6\u7684\u6700\u5927\u904D\u5386\u6761\u76EE\u6570")
});
var ICONS = {
  system: "broom",
  browser: "globe",
  privacy: "shield",
  disk: "disk",
  apps: "package",
  startup: "rocket",
  dev: "code",
  ai: "robot"
};
var sharedWalkIndex = createWalkIndex();
var CATALOG = {
  ...catalog_default,
  categories: [...catalog_default.categories, ...extra_default.categories]
};
var suppressedWalkErrors = 0;
var ACCESS_DENIED = /EACCES|EPERM|operation not permitted|access is denied|拒绝访问|权限不足/i;
function walkErrorHandler(scan) {
  return (targetPath, error) => {
    const message = String(error);
    if (ACCESS_DENIED.test(message) || scan.pathPolicy.isProtected(targetPath)) {
      suppressedWalkErrors++;
      return;
    }
    scan.addError({ path: targetPath, message });
  };
}
async function checkRuleScanRoot(root, scan) {
  let stat;
  try {
    stat = await fs2.lstat(toLongPath(root));
  } catch (error) {
    const code = error.code;
    const message = `\u65E0\u6CD5\u68C0\u67E5\u89C4\u5219\u626B\u63CF\u6839\uFF1A${String(error)}`;
    if (code === "ENOENT" || code === "ENOTDIR") {
      scan.reportRoot(root, "unsupported", "\u89C4\u5219\u626B\u63CF\u6839\u5728\u5F53\u524D\u73AF\u5883\u4E0D\u5B58\u5728");
    } else {
      scan.reportRoot(root, "inaccessible", message);
      scan.markIncomplete(message, root);
      scan.addError({ path: root, message, code });
    }
    return false;
  }
  if (stat.isSymbolicLink()) {
    scan.reportRoot(root, "excluded", "\u89C4\u5219\u626B\u63CF\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
    scan.markExcluded(root, "\u89C4\u5219\u626B\u63CF\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
    return false;
  }
  if (!stat.isDirectory()) {
    scan.reportRoot(root, "unsupported", "\u89C4\u5219\u626B\u63CF\u76EE\u6807\u4E0D\u662F\u76EE\u5F55");
    return false;
  }
  return true;
}
async function* walkWithCoverage(root, scan, options = {}) {
  if (!await checkRuleScanRoot(root, scan)) return;
  let completed = false;
  let incompleteReason;
  scan.reportRoot(root, "incomplete", "\u89C4\u5219\u626B\u63CF\u8FDB\u884C\u4E2D", "progress");
  try {
    for await (const entry of walk(root, {
      ...options,
      index: options.index ?? sharedWalkIndex,
      shouldEnter: (dir, depth) => {
        const should = options.shouldEnter?.(dir, depth) ?? true;
        if (!should) scan.markExcluded(dir, "\u89C4\u5219\u76EE\u5F55\u8FC7\u6EE4\u6761\u4EF6");
        return should;
      },
      onError: (target, error) => {
        incompleteReason = `\u76EE\u5F55/\u6587\u4EF6\u8BFB\u53D6\u5931\u8D25\uFF1A${String(error)}`;
        scan.markIncomplete(incompleteReason, target);
        options.onError?.(target, error);
      },
      onSkip: (target, reason) => {
        if (reason === "link") scan.markExcluded(target, "\u7B26\u53F7\u94FE\u63A5/\u8054\u63A5\u70B9\u4E0D\u8DDF\u968F\u626B\u63CF");
        else {
          incompleteReason = reason === "max-depth" ? "\u8FBE\u5230\u6700\u5927\u626B\u63CF\u6DF1\u5EA6" : "\u8FBE\u5230\u904D\u5386\u6761\u76EE\u4E0A\u9650";
          scan.markIncomplete(incompleteReason, target);
        }
        options.onSkip?.(target, reason);
      }
    })) yield entry;
    completed = !scan.signal.aborted;
    if (!completed) incompleteReason = "\u626B\u63CF\u5DF2\u53D6\u6D88\u6216\u4E2D\u65AD";
  } finally {
    scan.reportRoot(root, completed && !incompleteReason ? "scanned" : "incomplete", incompleteReason ?? (completed ? void 0 : "\u89C4\u5219\u626B\u63CF\u672A\u6B63\u5E38\u5B8C\u6210"));
  }
}
async function folderSizeWithCoverage(target, scan, maxEntries) {
  const result = await folderSize(target, {
    maxEntries,
    signal: scan.signal,
    onError: (failedPath, error) => {
      scan.markIncomplete(`\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u5931\u8D25\uFF1A${String(error)}`, failedPath);
      scan.addError({ path: failedPath, message: String(error) });
    },
    onSkip: (skippedPath, reason) => {
      if (reason === "link") scan.markExcluded(skippedPath, "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u4E0D\u8DDF\u968F\u7B26\u53F7\u94FE\u63A5/\u8054\u63A5\u70B9");
      else scan.markIncomplete(reason === "max-depth" ? "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6DF1\u5EA6\u4E0A\u9650" : "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6761\u76EE\u4E0A\u9650", skippedPath);
    }
  });
  if (result.truncated) scan.markIncomplete(`\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6761\u76EE\u4E0A\u9650\uFF08${maxEntries}\uFF09`, target);
  return result;
}
function expandTemplate(template, env) {
  let value = template.trim();
  if (!value) return "";
  if (value.startsWith("~/") || value.startsWith("~\\")) value = path.join(env.userProfile, value.slice(2));
  value = value.replace(/%([^%]+)%/g, (_, name2) => env.get(name2) ?? `%${name2}%`);
  if (value.includes("%")) return "";
  return normalizePath(value);
}
function matchSegment(pattern, name2) {
  if (pattern === "*") return true;
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`, "i").test(name2);
}
function matchSegments(patterns, segments) {
  if (patterns.length !== segments.length) return false;
  return patterns.every((pattern, index) => matchSegment(pattern, segments[index]));
}
function canonicalizeExisting(target) {
  try {
    return normalizePath(realpathSync.native(target));
  } catch {
    return target;
  }
}
function ruleRoots(rule, env) {
  const target = rule.target;
  const roots = [];
  const push = (value) => {
    if (!value) return;
    const expanded = expandTemplate(value, env);
    if (expanded) roots.push(expanded);
  };
  target.paths?.forEach(push);
  push(target.path);
  target.bases?.forEach(push);
  push(target.base);
  return [...new Set(roots.map((root) => canonicalizeExisting(root)))];
}
function needsAdmin(rule, env) {
  if (rule.target.requiresAdmin) return true;
  return ruleRoots(rule, env).some((root) => /^[a-z]:\\windows(\\|$)/i.test(root) || /^[a-z]:\\programdata(\\|$)/i.test(root));
}
function policyAllowsItem(pathPolicy, path2, kind2, action) {
  const isClear = kind2 === "directory" && action === "clear";
  const clearCheck = isClear ? pathPolicy.checkClear(path2) : void 0;
  const policy = clearCheck?.allowed === true ? clearCheck : pathPolicy.check(path2);
  return policy.allowed;
}
function passesConditions(mtimeMs, size, target) {
  if (target.olderThanDays && target.olderThanDays > 0) {
    if (!mtimeMs || Date.now() - mtimeMs < target.olderThanDays * 864e5) return false;
  }
  if (target.minSizeMb && target.minSizeMb > 0) {
    if (size < target.minSizeMb * 1024 * 1024) return false;
  }
  return true;
}
function isExcluded(dir, target) {
  if (!target.excludeDirs?.length) return false;
  const name2 = path.basename(dir).toLowerCase();
  return target.excludeDirs.some((item) => item.toLowerCase() === name2);
}
async function scanRule(rule, scan, options) {
  const target = rule.target;
  const env = scan.env;
  const drafts = [];
  const roots = ruleRoots(rule, env);
  if (!roots.length) {
    scan.markIncomplete(`\u89C4\u5219\u300C${rule.id}\u300D\u6CA1\u6709\u53EF\u5C55\u5F00\u7684\u626B\u63CF\u6839\u76EE\u5F55\uFF0C\u53EF\u80FD\u5B58\u5728\u672A\u89E3\u6790\u7684\u73AF\u5883\u53D8\u91CF\u6216\u7A7A\u8DEF\u5F84`);
    return drafts;
  }
  if (target.action === "report") {
    for (const root of roots) scan.reportRoot(root, "excluded", "\u8BE5\u89C4\u5219\u4EC5\u7528\u4E8E\u62A5\u544A\uFF0C\u4E0D\u751F\u6210\u6E05\u7406\u9879");
    return drafts;
  }
  const push = (draft) => {
    if (drafts.length >= options.maxItems) {
      scan.markIncomplete(`\u5355\u6761\u89C4\u5219\u5019\u9009\u8FBE\u5230\u4E0A\u9650\uFF08${options.maxItems}\uFF09\uFF0C\u540E\u7EED\u547D\u4E2D\u672A\u4E0A\u62A5`);
      return;
    }
    let next = target.skipIfInUse ? { ...draft, meta: { ...draft.meta ?? {}, skipIfInUse: true } } : draft;
    if (target.readonly === true) {
      next = {
        ...next,
        readonly: true,
        defaultSelected: false,
        recommended: false,
        meta: { ...next.meta ?? {}, action: "report", readonlyReason: "personal-data" },
        note: next.note ? `${next.note}\uFF1B\u53EA\u8BFB\u62A5\u544A\uFF1ACordClean \u4E0D\u4F1A\u5220\u9664\uFF0C\u8BF7\u6253\u5F00\u4F4D\u7F6E\u540E\u81EA\u884C\u5904\u7406` : "\u53EA\u8BFB\u62A5\u544A\uFF1ACordClean \u4E0D\u4F1A\u5220\u9664\uFF0C\u8BF7\u6253\u5F00\u4F4D\u7F6E\u540E\u81EA\u884C\u5904\u7406"
      };
    }
    drafts.push({ rule, draft: next });
  };
  if (target.type === "clear_dir" || target.type === "delete_dir") {
    for (const root of roots) {
      scan.throwIfAborted();
      if (!await checkRuleScanRoot(root, scan)) continue;
      if (target.readonly === true) {
        const size2 = await folderSizeWithCoverage(root, scan, options.maxEntriesPerDir);
        if (size2.truncated) scan.markIncomplete(`\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6761\u76EE\u4E0A\u9650\uFF08${options.maxEntriesPerDir}\uFF09`, root);
        scan.reportRoot(root, size2.truncated || size2.errors > 0 ? "incomplete" : "scanned", size2.truncated ? "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u4E0A\u9650" : size2.errors ? "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u5B58\u5728\u8BFB\u53D6\u9519\u8BEF" : void 0);
        push({
          path: root,
          kind: "directory",
          size: size2.bytes,
          mtimeMs: 0,
          note: rule.note || "\u8BE5\u6E05\u7406\u9879\u4EC5\u7528\u4E8E\u53EA\u8BFB\u62A5\u544A\uFF0CCordClean \u4E0D\u4F1A\u76F4\u63A5\u5220\u9664",
          meta: { ruleId: rule.id, action: "report" }
        });
        continue;
      }
      const action = target.type === "delete_dir" ? "delete" : target.action ?? "clear";
      if (action === "delete") {
        push({ path: root, kind: "directory", size: 0, meta: { ruleId: rule.id, action: "delete" } });
        scan.reportRoot(root, "scanned");
        continue;
      }
      const size = await folderSizeWithCoverage(root, scan, options.maxEntriesPerDir);
      if (size.truncated) scan.markIncomplete(`\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u6761\u76EE\u4E0A\u9650\uFF08${options.maxEntriesPerDir}\uFF09`, root);
      scan.reportRoot(root, size.truncated || size.errors > 0 ? "incomplete" : "scanned", size.truncated ? "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u8FBE\u5230\u4E0A\u9650" : size.errors ? "\u76EE\u5F55\u4F53\u79EF\u7EDF\u8BA1\u5B58\u5728\u8BFB\u53D6\u9519\u8BEF" : void 0);
      if (!size.bytes) continue;
      if (!passesConditions(0, size.bytes, target)) continue;
      const targetPaths = [target.path, ...target.paths ?? []].filter(Boolean).map((item) => String(item));
      const isWholeTempRoot = rule.category === "system_temp" && targetPaths.some((item) => /^%(TEMP|TMP)%$/i.test(item));
      if (isWholeTempRoot) {
        for await (const entry of walkWithCoverage(root, scan, {
          signal: scan.signal,
          maxDepth: 1,
          maxEntries: Math.max(1, options.maxItems),
          onError: walkErrorHandler(scan)
        })) {
          const entryKey = pathKey(entry.path);
          if (entryKey === pathKey(root)) continue;
          if (entryKey.startsWith(pathKey(env.dataDir) + "\\")) {
            scan.markExcluded(entry.path, "CordClean \u81EA\u8EAB\u6570\u636E\u76EE\u5F55\u4FDD\u62A4");
            continue;
          }
          const entrySize = entry.isDirectory ? (await folderSizeWithCoverage(entry.path, scan, options.maxEntriesPerDir)).bytes : entry.size;
          push({
            path: entry.path,
            kind: entry.isDirectory ? "directory" : "file",
            size: entrySize,
            mtimeMs: entry.mtimeMs,
            recommended: false,
            note: "\u4E34\u65F6\u76EE\u5F55\u5185\u5BB9\uFF08\u9ED8\u8BA4\u4E0D\u52FE\u9009\uFF1B\u53EF\u80FD\u6B63\u88AB\u7A0B\u5E8F\u5360\u7528\uFF0C\u786E\u8BA4\u540E\u518D\u9009\u62E9\uFF09",
            meta: { ruleId: rule.id, action: "delete", parent: "TEMP" }
          });
        }
        continue;
      }
      push({
        path: root,
        kind: "directory",
        size: size.bytes,
        meta: { ruleId: rule.id, action: "clear", files: size.files }
      });
    }
    return drafts;
  }
  if (target.type === "glob_files" || target.type === "glob_dirs") {
    const patternSegments = (target.pattern ?? "*").split(/[\\/]+/).filter(Boolean);
    const wantDirectory = target.type === "glob_dirs";
    const action = target.action ?? (wantDirectory ? "delete" : "clear");
    for (const root of roots) {
      scan.throwIfAborted();
      if (!await checkRuleScanRoot(root, scan)) continue;
      for await (const entry of walkWithCoverage(root, scan, {
        signal: scan.signal,
        maxDepth: patternSegments.length,
        onError: walkErrorHandler(scan),
        shouldEnter: (dir) => !isExcluded(dir, target)
      })) {
        if (entry.isDirectory !== wantDirectory) continue;
        const relative = entry.path.slice(root.length + 1);
        const segments = relative.split(/[\\/]+/);
        if (!matchSegments(patternSegments, segments)) continue;
        if (!passesConditions(entry.mtimeMs, entry.size, target)) continue;
        const size = wantDirectory ? (await folderSizeWithCoverage(entry.path, scan, options.maxEntriesPerDir)).bytes : entry.size;
        push({
          path: entry.path,
          kind: wantDirectory ? "directory" : "file",
          mtimeMs: entry.mtimeMs,
          size,
          meta: { ruleId: rule.id, action: wantDirectory ? action === "clear" ? "clear" : "delete" : "delete" }
        });
      }
    }
    return drafts;
  }
  if (target.type === "compact_db") {
    const patternSegments = (target.pattern ?? "*").split(/[\\/]+/).filter(Boolean);
    for (const root of roots) {
      scan.throwIfAborted();
      if (!await checkRuleScanRoot(root, scan)) continue;
      for await (const entry of walkWithCoverage(root, scan, {
        signal: scan.signal,
        maxDepth: patternSegments.length,
        onError: walkErrorHandler(scan)
      })) {
        if (entry.isDirectory) continue;
        const segments = entry.path.slice(root.length + 1).split(/[\\/]+/);
        if (!matchSegments(patternSegments, segments)) continue;
        push({
          path: entry.path,
          kind: "file",
          size: entry.size,
          meta: { ruleId: rule.id, action: "compact" },
          note: "SQLite VACUUM\uFF1A\u53EA\u56DE\u6536\u7A7A\u95F2\u9875\uFF0C\u4E0D\u5220\u9664\u6570\u636E\uFF08\u9700\u5148\u9000\u51FA\u6D4F\u89C8\u5668\uFF09"
        });
      }
    }
    return drafts;
  }
  if (target.type === "files_by_rule") {
    const patternSegments = target.pattern ? target.pattern.split(/[\\/]+/).filter(Boolean) : [];
    const maxDepth = Math.max(1, patternSegments.length || 1);
    for (const root of roots) {
      scan.throwIfAborted();
      if (!await checkRuleScanRoot(root, scan)) continue;
      for await (const entry of walkWithCoverage(root, scan, {
        signal: scan.signal,
        maxDepth,
        onError: walkErrorHandler(scan)
      })) {
        if (entry.isDirectory) continue;
        if (patternSegments.length) {
          const segments = entry.path.slice(root.length + 1).split(/[\\/]+/);
          if (!matchSegments(patternSegments, segments)) continue;
        }
        if (!passesConditions(entry.mtimeMs, entry.size, target)) continue;
        push({ path: entry.path, kind: "file", size: entry.size, mtimeMs: entry.mtimeMs, meta: { ruleId: rule.id, action: "delete" } });
      }
    }
    return drafts;
  }
  if (target.type === "find_dirs") {
    const names = new Set((target.names ?? []).map((name2) => name2.toLowerCase()));
    if (!names.size) {
      scan.markIncomplete(`\u89C4\u5219\u300C${rule.id}\u300D\u672A\u914D\u7F6E\u76EE\u5F55\u540D\u79F0\uFF0C\u65E0\u6CD5\u6267\u884C\u76EE\u5F55\u5339\u914D`);
      return drafts;
    }
    for (const root of roots) {
      scan.throwIfAborted();
      if (!await checkRuleScanRoot(root, scan)) continue;
      for await (const entry of walkWithCoverage(root, scan, {
        signal: scan.signal,
        maxDepth: target.maxDepth ?? 8,
        shouldEnter: (dir) => !isExcluded(dir, target),
        onError: walkErrorHandler(scan)
      })) {
        if (!entry.isDirectory) continue;
        if (!names.has(path.basename(entry.path).toLowerCase())) continue;
        if (!passesConditions(entry.mtimeMs, 0, target)) continue;
        const folder = await folderSizeWithCoverage(entry.path, scan, options.maxEntriesPerDir);
        const size = folder.bytes;
        push({ path: entry.path, kind: "directory", size, meta: { ruleId: rule.id, action: "delete" } });
      }
    }
    return drafts;
  }
  return drafts;
}
var index_default = defineCleanerPlugin({
  name: "rule-pack",
  version: "2.0.0",
  description: "\u89C4\u5219\u5E93\uFF1A\u628A JSON \u89C4\u5219\u81EA\u52A8\u8F6C\u6362\u4E3A\u6E05\u7406\u80FD\u529B\uFF08\u65B0\u589E\u6E05\u7406\u57DF\u53EA\u9700\u52A0\u6570\u636E\uFF09",
  inject: ["cleaner", "rules", "pathPolicy", "system", "settings", "evaluator"],
  Config,
  async setup(ctx, config) {
    const settings = ctx.settings.get();
    if (!CATALOG?.categories?.length) return;
    const catalogSchema = normalizeRuleSchema(CATALOG);
    if (catalogSchema.issues.length) {
      for (const issue of catalogSchema.issues) ctx.logger.warn("\u89C4\u5219\u5305 schema \u95EE\u9898\uFF1A%s", issue.message);
      if (!catalogSchema.schemaVersion) return;
    }
    const customCategories = [];
    if (settings.rules.includeCustom) {
      const groups = /* @__PURE__ */ new Map();
      for (const rule of settings.rules.custom) {
        if (!rule?.target?.type || !rule.id) continue;
        const key = rule.category || "ai-custom";
        let group = groups.get(key);
        if (!group) {
          group = {
            key,
            label: rule.categoryLabel ?? key,
            risk: rule.risk ?? "caution",
            categoryId: rule.categoryId ?? "apps",
            rules: []
          };
          groups.set(key, group);
          customCategories.push(group);
        }
        group.rules.push(rule);
      }
    }
    const categories = [...CATALOG.categories, ...customCategories].filter((category) => {
      if (config.exclude.includes(category.key)) return false;
      if (config.only.length && !config.only.includes(category.key)) return false;
      if (category.risk === "risky" && !settings.rules.includeRisky) return false;
      return true;
    });
    for (const category of categories) {
      const rules = category.rules.filter((rule) => rule.enabled !== false).filter((rule) => SUPPORTED_RULE_TYPES.includes(rule.target.type)).filter((rule) => rule.target.deepOnly !== true || settings.rules.includeDeep).map((rule) => ({
        ...rule,
        category: category.key,
        categoryLabel: category.label,
        categoryId: category.categoryId,
        categoryNote: category.note,
        source: rule.source ?? "imported",
        version: rule.version ?? 1,
        schemaVersion: rule.schemaVersion ?? CURRENT_RULE_SCHEMA_VERSION
      }));
      if (!rules.length) continue;
      const env = ctx.system.env;
      const imported = await ctx.rules.importRules(ctx, rules, (rule) => ruleRoots(rule, env));
      for (const item of imported.rejected) ctx.logger.debug("\u89C4\u5219\u88AB\u62D2\u7EDD\uFF08%s\uFF09\uFF1A%s", item.ruleId, item.reason);
      if (imported.rejected.length) {
        ctx.logger.info("\u89C4\u5219\u5305 %s\uFF1A%d \u6761\u89C4\u5219\u56E0\u5B89\u5168\u7B56\u7565\u8DF3\u8FC7\uFF08\u8BE6\u89C1 debug \u65E5\u5FD7\uFF09", category.key, imported.rejected.length);
      }
      const accepted = imported.accepted;
      if (!accepted.length) continue;
      const adminRequired = accepted.some((rule) => needsAdmin(rule, env));
      const expandedTargets = [...new Set(accepted.flatMap((rule) => ruleRoots(rule, env)))].slice(0, 8);
      ctx.effect(() => {
        const disposers = accepted.flatMap((rule) => ruleRoots(rule, env)).map((root) => ctx.pathPolicy.addRoot(root, `rule-pack:${category.key}`));
        return () => disposers.forEach((dispose) => dispose());
      });
      ctx.effect(
        () => ctx.cleaner.define({
          id: `rule:${category.key}`,
          name: category.label,
          description: category.note?.slice(0, 120) ?? `\u89C4\u5219\u5305\uFF1A${accepted.length} \u6761\u89C4\u5219`,
          category: category.categoryId,
          risk: category.risk,
          icon: ICONS[category.categoryId] ?? "broom",
          defaultSelected: category.risk === "safe" && !adminRequired && !accepted.some((rule) => rule.source === "ai"),
          requiresAdmin: adminRequired,
          targets: expandedTargets,
          tips: [
            `\u5171 ${accepted.length} \u6761\u89C4\u5219\uFF0C\u6765\u81EA\u89C4\u5219\u5E93`,
            "\u89C4\u5219\u547D\u4E2D\u540E\u4ECD\u4F1A\u7ECF\u8FC7\u8DEF\u5F84\u7B56\u7565\u3001\u8BC4\u4F30\u5668\u4E0E\u8865\u507F\u94FE"
          ],
          async scan(scan) {
            const drafts = await scanCategory(scan);
            if (!drafts.length) return;
            const inputs = drafts.map(({ rule, draft }) => {
              const kind2 = draft.kind === "directory" ? "directory" : "file";
              const action = typeof draft.meta?.action === "string" ? draft.meta.action : void 0;
              return {
                rule,
                path: draft.path,
                kind: kind2,
                size: draft.size ?? 0,
                mtimeMs: 0,
                // 与引擎 cleaner.pushItem 对齐：clear 先查清空白名单，不允许再回落普通允许根，
                // 避免把引擎允许清理的项误判为 protected、向用户输出错误说明
                protected: !policyAllowsItem(scan.pathPolicy, draft.path, kind2, action)
              };
            });
            const results = await ctx.evaluator.evaluate(inputs);
            for (let index = 0; index < drafts.length; index++) {
              const { rule, draft } = drafts[index];
              const result = results[index];
              scan.emit({
                ...draft,
                risk: result?.risk ?? rule.risk,
                defaultSelected: result?.suggest === true && draft.recommended !== false && rule.source !== "ai",
                ...rule.source === "ai" ? { recommended: false } : {},
                note: draft.note ?? result?.reason ?? rule.note,
                meta: { ...draft.meta, ruleId: rule.id, ruleName: rule.name, strategy: result?.strategy }
              });
            }
          }
        })
      );
      async function scanCategory(scan) {
        suppressedWalkErrors = 0;
        const perRule = await mapLimit(accepted, Math.max(1, settings.scan.concurrency), async (rule) => {
          scan.throwIfAborted();
          return scanRule(rule, scan, {
            maxItems: config.maxItemsPerCategory,
            maxEntriesPerDir: Math.min(config.maxEntriesPerDir, settings.scan.maxEntriesPerTask)
          });
        });
        const output = perRule.flat();
        if (output.length > config.maxItemsPerCategory) scan.markIncomplete(`\u89C4\u5219\u5206\u7C7B\u5019\u9009\u8FBE\u5230\u4E0A\u9650\uFF08${config.maxItemsPerCategory}\uFF09\uFF0C\u53E6\u6709 ${output.length - config.maxItemsPerCategory} \u9879\u672A\u4E0A\u62A5`);
        return output.slice(0, config.maxItemsPerCategory);
      }
    }
  }
});

// packages/plugins/rule-pack/src/worker-entry.ts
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
