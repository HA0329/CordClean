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

// packages/plugins/scheduler/src/index.ts
var import_schemastery = __toESM(require_lib2(), 1);
import { createHash } from "node:crypto";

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
function getScanCompleteness(report) {
  const tasks = Array.isArray(report.tasks) ? report.tasks : [];
  const errors = Array.isArray(report.errors) ? report.errors : [];
  const stats = report.stats;
  const statsValid = Boolean(stats && Number.isFinite(stats.files) && stats.files >= 0 && Number.isFinite(stats.dirs) && stats.dirs >= 0 && Number.isFinite(stats.bytes) && stats.bytes >= 0 && Number.isInteger(stats.errors) && stats.errors >= 0 && typeof stats.truncated === "boolean");
  const statsErrors = stats && Number.isFinite(stats.errors) ? Math.max(0, Number(stats.errors)) : 0;
  const taskErrorCount = tasks.reduce((sum, task) => {
    const count = task?.errorCount;
    return sum + (Number.isFinite(count) ? Math.max(0, Number(count)) : 0);
  }, 0);
  const errorCount = Math.max(statsErrors, errors.length);
  const truncated = report.stats?.truncated === true;
  const cancelled = report.cancelled === true || tasks.some((task) => task?.status === "cancelled");
  const failedTasks = tasks.filter((task) => task?.status === "error").length;
  const partialTasks = tasks.filter((task) => task?.status === "partial").length;
  const skippedTasks = tasks.filter((task) => task?.status === "skipped").length;
  const validTaskStatuses = ["ok", "partial", "error", "skipped", "cancelled"];
  const unknownTasks = tasks.filter((task) => !task || !validTaskStatuses.includes(task.status)).length;
  const invalidTaskRecords = tasks.some((task) => !task || typeof task.taskId !== "string" || !task.taskId || task.errorCount !== void 0 && (!Number.isInteger(task.errorCount) || task.errorCount < 0));
  const coverage = report.coverage;
  const coverageProblems = [];
  if (coverage) {
    const counts = [coverage.declaredRoots, coverage.scannedRoots, coverage.inaccessibleRoots, coverage.excludedRoots, coverage.unsupportedRoots, coverage.incompleteRoots, coverage.excludedCount];
    if (counts.some((value) => !Number.isInteger(value) || value < 0)) {
      coverageProblems.push("\u626B\u63CF\u8986\u76D6\u7EDF\u8BA1\u5B57\u6BB5\u65E0\u6548");
    } else {
      const classified = coverage.scannedRoots + coverage.inaccessibleRoots + coverage.excludedRoots + coverage.unsupportedRoots + coverage.incompleteRoots;
      if (classified !== coverage.declaredRoots) coverageProblems.push("\u626B\u63CF\u6839\u76EE\u5F55\u603B\u6570\u4E0E\u5404\u72B6\u6001\u6570\u91CF\u4E0D\u4E00\u81F4");
    }
    if (!Array.isArray(coverage.roots) || !Array.isArray(coverage.excludedSamples) || !Array.isArray(coverage.incompleteReasons) || typeof coverage.samplesTruncated !== "boolean") {
      coverageProblems.push("\u626B\u63CF\u8986\u76D6\u660E\u7EC6\u7ED3\u6784\u65E0\u6548");
    } else {
      const allowed = /* @__PURE__ */ new Set(["scanned", "inaccessible", "excluded", "unsupported", "incomplete"]);
      const sampleCounts = { scanned: 0, inaccessible: 0, excluded: 0, unsupported: 0, incomplete: 0 };
      let invalidRootSample = false;
      for (const root of coverage.roots) {
        if (!root || typeof root.path !== "string" || !root.path.trim() || !allowed.has(root.status)) {
          invalidRootSample = true;
          continue;
        }
        sampleCounts[root.status]++;
      }
      if (invalidRootSample || coverage.roots.length > coverage.declaredRoots || !coverage.samplesTruncated && coverage.roots.length !== coverage.declaredRoots) coverageProblems.push("\u626B\u63CF\u6839\u76EE\u5F55\u660E\u7EC6\u5305\u542B\u65E0\u6548\u8BB0\u5F55\u6216\u672A\u5B8C\u6574\u5C55\u793A");
      if (sampleCounts.scanned > coverage.scannedRoots || sampleCounts.inaccessible > coverage.inaccessibleRoots || sampleCounts.excluded > coverage.excludedRoots || sampleCounts.unsupported > coverage.unsupportedRoots || sampleCounts.incomplete > coverage.incompleteRoots) {
        coverageProblems.push("\u626B\u63CF\u6839\u76EE\u5F55\u6837\u672C\u4E0E\u6C47\u603B\u72B6\u6001\u6570\u91CF\u4E0D\u4E00\u81F4");
      }
      if (coverage.excludedSamples.length > coverage.excludedCount || coverage.excludedSamples.some((sample) => !sample || typeof sample.path !== "string" || typeof sample.reason !== "string")) coverageProblems.push("\u4E3B\u52A8\u6392\u9664\u660E\u7EC6\u7ED3\u6784\u65E0\u6548");
      if (coverage.incompleteReasons.some((reason) => typeof reason !== "string")) coverageProblems.push("\u626B\u63CF\u8986\u76D6\u7F3A\u53E3\u539F\u56E0\u7ED3\u6784\u65E0\u6548");
      if (coverage.incompleteReasons.length > 0 || coverage.inaccessibleRoots > 0 || coverage.unsupportedRoots > 0 || coverage.incompleteRoots > 0) {
        coverageProblems.push("\u626B\u63CF\u6839\u76EE\u5F55\u6216\u63D2\u4EF6\u62A5\u544A\u7684\u8986\u76D6\u8303\u56F4\u672A\u5B8C\u6210");
      }
    }
  }
  const reasons = /* @__PURE__ */ new Set();
  if (report.completeness && Array.isArray(report.completeness.reasons)) {
    for (const reason of report.completeness.reasons) if (typeof reason === "string" && reason) reasons.add(reason);
  }
  if (typeof report.cancelled !== "boolean") reasons.add("\u626B\u63CF\u53D6\u6D88\u72B6\u6001\u7F3A\u5931\u6216\u65E0\u6548");
  if (!statsValid) reasons.add("\u626B\u63CF\u7EDF\u8BA1\u5B57\u6BB5\u7F3A\u5931\u6216\u65E0\u6548");
  if (cancelled) reasons.add("\u626B\u63CF\u5DF2\u53D6\u6D88");
  if (truncated) reasons.add("\u626B\u63CF\u7ED3\u679C\u8FBE\u5230\u4E0A\u9650\u6216\u88AB\u622A\u65AD");
  if (errorCount > 0) reasons.add(`\u626B\u63CF\u8BB0\u5F55 ${errorCount} \u6761\u9519\u8BEF`);
  if (taskErrorCount > 0 && errorCount === 0) reasons.add(`\u4EFB\u52A1\u7EA7\u9519\u8BEF\u8BA1\u6570\u62A5\u544A ${taskErrorCount} \u6761\uFF0C\u4F46\u6C47\u603B\u9519\u8BEF\u8BA1\u6570\u4E3A\u96F6`);
  if (failedTasks > 0) reasons.add(`${failedTasks} \u4E2A\u4EFB\u52A1\u5931\u8D25`);
  if (partialTasks > 0) reasons.add(`${partialTasks} \u4E2A\u4EFB\u52A1\u90E8\u5206\u5B8C\u6210`);
  if (skippedTasks > 0) reasons.add(`${skippedTasks} \u4E2A\u4EFB\u52A1\u88AB\u8DF3\u8FC7`);
  if (unknownTasks > 0) reasons.add(`${unknownTasks} \u4E2A\u4EFB\u52A1\u72B6\u6001\u65E0\u6CD5\u8BC6\u522B`);
  if (invalidTaskRecords) reasons.add("\u4EFB\u52A1\u626B\u63CF\u8BB0\u5F55\u7ED3\u6784\u65E0\u6548");
  if (!tasks.length) reasons.add("\u7F3A\u5C11\u4EFB\u52A1\u8986\u76D6\u660E\u7EC6\uFF0C\u65E0\u6CD5\u8BC1\u660E\u626B\u63CF\u5B8C\u6574");
  for (const problem of coverageProblems) reasons.add(problem);
  const explicit = report.completeness;
  if (explicit) {
    const summaryValid = ["complete", "partial", "limited", "cancelled"].includes(explicit.status) && Number.isInteger(explicit.requestedTasks) && explicit.requestedTasks > 0 && Number.isInteger(explicit.settledTasks) && explicit.settledTasks === tasks.length && explicit.requestedTasks === tasks.length && explicit.partialTasks === partialTasks && explicit.failedTasks === failedTasks && explicit.skippedTasks === skippedTasks && explicit.errorCount === errorCount && (explicit.status !== "complete" || explicit.partialTasks === 0 && explicit.failedTasks === 0 && explicit.skippedTasks === 0 && explicit.errorCount === 0 && taskErrorCount === 0 && explicit.errorsTruncated === false);
    if (!summaryValid) reasons.add("\u626B\u63CF\u5B8C\u6574\u6027\u6C47\u603B\u4E0E\u5B9E\u9645\u4EFB\u52A1\u7ED3\u679C\u4E0D\u4E00\u81F4");
    if (explicit.status === "complete" && tasks.some((task) => !task || task.status !== "ok")) reasons.add("\u5B8C\u6574\u72B6\u6001\u4E0E\u4EFB\u52A1\u72B6\u6001\u4E0D\u4E00\u81F4");
    if (explicit.status === "complete" && taskErrorCount > 0) reasons.add("\u5B8C\u6574\u72B6\u6001\u4E0E\u4EFB\u52A1\u7EA7\u9519\u8BEF\u8BA1\u6570\u4E0D\u4E00\u81F4");
    if (explicit.status === "complete" && !coverage) reasons.add("\u5B8C\u6574\u72B6\u6001\u7F3A\u5C11\u626B\u63CF\u8986\u76D6\u8BC1\u636E");
    if (explicit.status === "complete" && (!statsValid || typeof report.cancelled !== "boolean")) reasons.add("\u5B8C\u6574\u72B6\u6001\u7F3A\u5C11\u6709\u6548\u7684\u626B\u63CF\u7EDF\u8BA1\u6216\u53D6\u6D88\u72B6\u6001");
    if (explicit.errorsTruncated && explicit.status === "complete") reasons.add("\u5B8C\u6574\u72B6\u6001\u4E0E\u9519\u8BEF\u660E\u7EC6\u622A\u65AD\u6807\u8BB0\u4E0D\u4E00\u81F4");
  }
  const hasContradiction = reasons.size > 0;
  let status;
  if (cancelled) status = "cancelled";
  else if (truncated) status = "limited";
  else if (explicit && explicit.status !== "complete" && ["partial", "limited", "cancelled"].includes(explicit.status)) status = explicit.status;
  else if (hasContradiction) status = "partial";
  else if (explicit?.status === "complete" || tasks.length > 0) status = "complete";
  else status = "partial";
  return {
    status,
    requestedTasks: explicit?.requestedTasks ?? tasks.length,
    settledTasks: explicit?.settledTasks ?? tasks.length,
    partialTasks,
    failedTasks,
    skippedTasks,
    errorCount,
    errorsTruncated: Boolean(explicit?.errorsTruncated || errorCount > errors.length),
    reasons: [...reasons]
  };
}

// packages/utils/src/utils.ts
function errorMessage(error) {
  if (error instanceof Error) {
    const code = error.code;
    return code ? `${code}: ${error.message}` : error.message;
  }
  return String(error);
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

// packages/plugins/scheduler/src/schedule.ts
var APP_RUNNING_ONLY = true;
var CHECK_INTERVAL_MS = 3e4;
var MIN_INTERVAL_MINUTES = 15;
var MAX_INTERVAL_MINUTES = 24 * 60;
var DEFAULT_INTERVAL_MINUTES = 120;
var DEFAULT_AT_HOUR = 3;
var DEFAULT_AT_MINUTE = 0;
var MAX_FUTURE_SKEW_MS = 5 * 6e4;
function toNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) return Number(value);
  return Number.NaN;
}
function clampEveryMinutes(value) {
  const num = toNumber(value);
  if (!Number.isFinite(num)) return DEFAULT_INTERVAL_MINUTES;
  return Math.min(MAX_INTERVAL_MINUTES, Math.max(MIN_INTERVAL_MINUTES, Math.round(num)));
}
function clampAtHour(value) {
  const num = toNumber(value);
  if (!Number.isFinite(num)) return DEFAULT_AT_HOUR;
  return Math.min(23, Math.max(0, Math.round(num)));
}
function clampAtMinute(value) {
  const num = toNumber(value);
  if (!Number.isFinite(num)) return DEFAULT_AT_MINUTE;
  return Math.min(59, Math.max(0, Math.round(num)));
}
function intervalMs(everyMinutes) {
  return clampEveryMinutes(everyMinutes) * 6e4;
}
function toTimestamp(value, now = Date.now()) {
  const num = toNumber(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (num > now + MAX_FUTURE_SKEW_MS) return 0;
  return Math.trunc(num);
}
function sanitizeLastRuns(value, now = Date.now()) {
  const result = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  for (const [key, raw] of Object.entries(value)) {
    const id = typeof key === "string" ? key.trim() : "";
    if (!id) continue;
    const timestamp = toTimestamp(raw, now);
    if (timestamp > 0) result[id] = timestamp;
  }
  return result;
}
function pruneLastRuns(value, plans, now = Date.now()) {
  const safe = sanitizeLastRuns(value, now);
  const activeIds = /* @__PURE__ */ new Set();
  for (const plan of Array.isArray(plans) ? plans : []) {
    if (plan && typeof plan.id === "string" && plan.id.trim()) activeIds.add(plan.id.trim());
  }
  return Object.fromEntries(Object.entries(safe).filter(([id]) => activeIds.has(id)));
}
function isPlanEnabled(plan) {
  return !!plan && typeof plan === "object" && plan.enabled !== false;
}
function isUsablePlan(plan) {
  return !!plan && typeof plan === "object" && typeof plan.id === "string" && plan.id.trim().length > 0;
}
function dailyPointAt(plan, now = Date.now()) {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    clampAtHour(plan?.atHour),
    clampAtMinute(plan?.atMinute),
    0,
    0
  ).getTime();
}
function nextDailyPointAfter(plan, now) {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    clampAtHour(plan?.atHour),
    clampAtMinute(plan?.atMinute),
    0,
    0
  ).getTime();
}
function isDailyDue(plan, lastRunAt, now = Date.now()) {
  if (!isPlanEnabled(plan) || !plan) return false;
  const point = dailyPointAt(plan, now);
  if (now < point) return false;
  return toTimestamp(lastRunAt, now) < point;
}
function isIntervalDue(plan, lastRunAt, now = Date.now()) {
  if (!isPlanEnabled(plan) || !plan) return false;
  const last = toTimestamp(lastRunAt, now);
  if (last <= 0) return true;
  return now - last >= intervalMs(plan.everyMinutes);
}
function isDue(plan, lastRunAt, now = Date.now()) {
  if (!plan || typeof plan !== "object") return false;
  return plan.daily === true ? isDailyDue(plan, lastRunAt, now) : isIntervalDue(plan, lastRunAt, now);
}
function nextRunAt(plan, lastRunAt, now = Date.now()) {
  if (!isPlanEnabled(plan) || !plan) return null;
  const last = toTimestamp(lastRunAt, now);
  if (plan.daily === true) {
    const point = dailyPointAt(plan, now);
    if (now < point) return point;
    if (last < point) return now;
    return nextDailyPointAfter(plan, now);
  }
  const period = intervalMs(plan.everyMinutes);
  if (last <= 0) return now;
  const next = last + period;
  return next <= now ? now : next;
}
function missedOnStartup(plan, lastRunAt, startedAt = Date.now()) {
  if (!isPlanEnabled(plan) || !plan) return false;
  const last = toTimestamp(lastRunAt, startedAt);
  if (last <= 0) return false;
  if (plan.daily === true) {
    const point = dailyPointAt(plan, startedAt);
    return startedAt >= point && last < point;
  }
  return startedAt - last >= intervalMs(plan.everyMinutes);
}
function startupCatchupPlans(plans, lastRuns, startedAt = Date.now()) {
  const safeLastRuns = sanitizeLastRuns(lastRuns, startedAt);
  const result = [];
  for (const plan of Array.isArray(plans) ? plans : []) {
    if (!isUsablePlan(plan)) continue;
    const lastRunAt = safeLastRuns[plan.id] ?? 0;
    if (!missedOnStartup(plan, lastRunAt, startedAt)) continue;
    result.push({ plan, lastRunAt, nextAt: nextRunAt(plan, lastRunAt, startedAt) ?? startedAt, catchup: true });
  }
  return result;
}
function collectDuePlans(plans, lastRuns, now = Date.now()) {
  const safeLastRuns = sanitizeLastRuns(lastRuns, now);
  const result = [];
  for (const plan of Array.isArray(plans) ? plans : []) {
    if (!isUsablePlan(plan)) continue;
    const lastRunAt = safeLastRuns[plan.id] ?? 0;
    if (!isDue(plan, lastRunAt, now)) continue;
    result.push({ plan, lastRunAt, nextAt: nextRunAt(plan, lastRunAt, now) ?? now, catchup: false });
  }
  return result;
}

// packages/plugins/scheduler/src/index.ts
var finiteNumber = (min, max, fallback) => import_schemastery.default.transform(import_schemastery.default.number().min(min).max(max).default(fallback), (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
});
var PlanSchema = import_schemastery.default.object({
  id: import_schemastery.default.string().required(),
  name: import_schemastery.default.string().default("\u5B9A\u65F6\u4EFB\u52A1"),
  enabled: import_schemastery.default.boolean().default(true),
  daily: import_schemastery.default.boolean().default(false),
  everyMinutes: finiteNumber(15, 24 * 60, 120),
  atHour: finiteNumber(0, 23, 3),
  atMinute: finiteNumber(0, 59, 0),
  taskIds: import_schemastery.default.array(import_schemastery.default.string()).default([]),
  mode: import_schemastery.default.union(["scan", "clean"]).default("scan"),
  authorizedHash: import_schemastery.default.string().default("")
});
var Config = import_schemastery.default.object({
  plans: import_schemastery.default.array(PlanSchema).default([]),
  enabled: import_schemastery.default.boolean().default(false),
  everyMinutes: finiteNumber(15, 24 * 60, 120),
  taskIds: import_schemastery.default.array(import_schemastery.default.string()).default([]),
  mode: import_schemastery.default.union(["scan", "clean"]).default("scan"),
  authorizedHash: import_schemastery.default.string().default(""),
  daily: import_schemastery.default.boolean().default(false),
  atHour: finiteNumber(0, 23, 3),
  atMinute: finiteNumber(0, 59, 0)
});
var CATCHUP_DEBOUNCE_MS = 400;
var CATCHUP_FALLBACK_MS = 2e3;
function stableFingerprintValue(value) {
  if (Array.isArray(value)) return value.map((item) => stableFingerprintValue(item));
  if (!value || typeof value !== "object") return value;
  const record = value;
  const result = {};
  for (const key of Object.keys(record).sort()) {
    const item = record[key];
    if (typeof item === "function" || item === void 0) continue;
    result[key] = stableFingerprintValue(item);
  }
  return result;
}
function isThenable(value) {
  return Boolean(value) && typeof value.then === "function";
}
function rulesHash(ctx, scope = {}) {
  const settings = ctx.settings.get();
  const requestedIds = [...scope.taskIds ?? []].sort();
  const allTasksRaw = ctx.cleaner?.list?.() ?? [];
  const pluginsRaw = ctx.plugins?.list?.() ?? [];
  const rulesRaw = ctx.rules?.list?.() ?? [];
  const compute = (allTasks, pluginsAll, rulesAll) => {
    const tasks = (requestedIds.length ? allTasks.filter((task) => requestedIds.includes(task.id)) : allTasks).map((task) => ({
      id: task.id,
      pluginId: task.pluginId ?? "builtin",
      name: task.name,
      description: task.description,
      category: task.category,
      risk: task.risk,
      requiresAdmin: task.requiresAdmin,
      defaultSelected: task.defaultSelected,
      targets: [...task.targets ?? []].sort(),
      tips: [...task.tips ?? []].sort()
    })).sort((a, b) => a.id.localeCompare(b.id));
    const pluginIds = new Set(tasks.map((task) => task.pluginId));
    const plugins = pluginsAll.filter((plugin) => pluginIds.has(plugin.id)).map((plugin) => ({ id: plugin.id, version: plugin.version, config: plugin.config })).sort((a, b) => a.id.localeCompare(b.id));
    const rules = rulesAll.map((rule) => stableFingerprintValue(rule));
    return createHash("sha256").update(JSON.stringify(stableFingerprintValue({
      includeRisky: settings.rules.includeRisky,
      includeDeep: settings.rules.includeDeep,
      includeCustom: settings.rules.includeCustom,
      rules,
      tasks,
      plugins,
      // 绑定计划范围与执行模式。
      plan: {
        id: scope.id ?? "",
        taskIds: requestedIds,
        mode: scope.mode ?? "scan",
        everyMinutes: scope.everyMinutes ?? 0
      }
    }))).digest("hex").slice(0, 16);
  };
  if (isThenable(allTasksRaw) || isThenable(pluginsRaw) || isThenable(rulesRaw)) {
    return Promise.all([allTasksRaw, pluginsRaw, rulesRaw]).then(([allTasks, pluginsAll, rulesAll]) => compute(allTasks, pluginsAll, rulesAll));
  }
  return compute(allTasksRaw, pluginsRaw, rulesRaw);
}
function normalizeTaskIds(value) {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
  return [...new Set(ids)];
}
function normalizePlan(raw, index) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const source = raw;
  const id = typeof source.id === "string" ? source.id.trim() : "";
  if (!id) return null;
  const name2 = typeof source.name === "string" && source.name.trim() ? source.name.trim() : `\u8BA1\u5212 ${index + 1}`;
  const taskIds = normalizeTaskIds(source.taskIds);
  return {
    id,
    name: name2,
    enabled: source.enabled !== false,
    daily: source.daily === true,
    everyMinutes: clampEveryMinutes(source.everyMinutes),
    atHour: clampAtHour(source.atHour),
    atMinute: clampAtMinute(source.atMinute),
    taskIds,
    mode: source.mode === "clean" ? "clean" : "scan",
    authorizedHash: typeof source.authorizedHash === "string" ? source.authorizedHash.trim() : ""
  };
}
function normalizePlans(config) {
  const rawPlans = config && Array.isArray(config.plans) ? config.plans : [];
  const seen = /* @__PURE__ */ new Set();
  const plans = [];
  for (let index = 0; index < rawPlans.length; index++) {
    const plan = normalizePlan(rawPlans[index], index);
    if (!plan || seen.has(plan.id)) continue;
    seen.add(plan.id);
    plans.push(plan);
  }
  if (plans.length) return plans;
  const legacy = normalizePlan({
    id: "default",
    name: "\u9ED8\u8BA4\u8BA1\u5212",
    enabled: config?.enabled === true,
    daily: config?.daily,
    everyMinutes: config?.everyMinutes,
    atHour: config?.atHour,
    atMinute: config?.atMinute,
    taskIds: config?.taskIds,
    mode: config?.mode,
    authorizedHash: config?.authorizedHash
  }, 0);
  return legacy ? [legacy] : [];
}
var index_default = defineCleanerPlugin({
  name: "scheduler",
  version: "2.2.0",
  description: "\u591A\u8BA1\u5212\u5B9A\u65F6\u626B\u63CF\uFF1B\u542F\u52A8\u8865\u8DD1\u9519\u8FC7\u7684\u8BA1\u5212\uFF0C\u6388\u6743\u540E\u53EF\u81EA\u52A8\u6E05\u7406\u5B89\u5168\u9879\uFF0C\u89C4\u5219\u4E00\u53D8\u6388\u6743\u5931\u6548",
  inject: ["cleaner", "settings", "rules", "plugins"],
  Config,
  setup(ctx, config) {
    let active = true;
    let queue = Promise.resolve();
    const plans = () => normalizePlans(config);
    const readLastRuns = () => pruneLastRuns(ctx.settings.get().scheduler?.lastRuns, plans());
    const markRun = (planId) => {
      const next = readLastRuns();
      if (!plans().some((plan) => plan.id === planId)) return;
      next[planId] = Date.now();
      ctx.settings.set("scheduler.lastRuns", next);
    };
    const compactedRuns = readLastRuns();
    const storedRuns = ctx.settings.get().scheduler?.lastRuns ?? {};
    if (JSON.stringify(compactedRuns) !== JSON.stringify(storedRuns)) {
      ctx.settings.set("scheduler.lastRuns", compactedRuns);
    }
    const emitScan = (plan, payload, projectedLastRun) => {
      const at = Date.now();
      const lastRunAt = projectedLastRun ?? readLastRuns()[plan.id] ?? 0;
      ctx.emit("scheduler/scan", {
        at,
        appRunningOnly: APP_RUNNING_ONLY,
        nextAt: nextRunAt(plan, lastRunAt, at),
        ...payload
      });
    };
    const tasksReady = (plan) => {
      if (!plan.taskIds.length) return true;
      const cleaner = ctx.cleaner;
      if (typeof cleaner.has !== "function") return true;
      return plan.taskIds.every((taskId) => cleaner.has(taskId) === true);
    };
    const runPlan = async (plan, catchup = false) => {
      if (!active) return;
      try {
        const rawReport = await ctx.cleaner.scan(plan.taskIds.length ? { taskIds: plan.taskIds } : {});
        const report = rawReport && typeof rawReport === "object" ? rawReport : {};
        const reportItems = Array.isArray(report.items) ? report.items : [];
        const reportErrors = Array.isArray(report.errors) ? report.errors : [];
        let totalBytes = 0;
        for (const item of reportItems) if (Number.isFinite(item?.size) && item.size > 0) totalBytes += item.size;
        const runAt = Date.now();
        emitScan(plan, {
          planId: plan.id,
          planName: plan.name,
          items: reportItems.length,
          bytes: totalBytes,
          elapsedMs: report.elapsedMs,
          errors: report.stats?.errors ?? reportErrors.length,
          ...catchup ? { catchup: true } : {}
        }, runAt);
        if (plan.mode === "clean") {
          const hash = await rulesHash(ctx, plan);
          const completeness = getScanCompleteness(report);
          const incomplete = completeness.status !== "complete";
          const incompleteReason = incomplete ? `\u626B\u63CF\u4E0D\u5B8C\u6574\uFF1A${completeness.reasons.join("\uFF1B") || `\u72B6\u6001 ${completeness.status}\uFF1B\u4EFB\u52A1\u6216\u8986\u76D6\u8BC1\u636E\u672A\u901A\u8FC7\u6838\u9A8C`}\uFF0C\u672C\u6B21\u81EA\u52A8\u6E05\u7406\u5DF2\u963B\u6B62` : "";
          if (incomplete) {
            emitScan(plan, {
              planId: plan.id,
              planName: plan.name,
              blocked: true,
              reason: incompleteReason,
              scanIncomplete: true,
              errors: completeness.errorCount
            }, runAt);
          } else if (!plan.authorizedHash || plan.authorizedHash !== hash) {
            emitScan(plan, {
              planId: plan.id,
              planName: plan.name,
              blocked: true,
              reason: "\u6E05\u7406\u89C4\u5219\u3001\u4EFB\u52A1\u8303\u56F4\u3001\u63D2\u4EF6\u914D\u7F6E\u6216\u626B\u63CF\u76EE\u6807\u5DF2\u53D8\u5316\uFF0C\u81EA\u52A8\u6E05\u7406\u6388\u6743\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u6388\u6743"
            }, runAt);
          } else {
            const safeItems = reportItems.filter((item) => item && typeof item === "object" && !item.protected && item.risk === "safe");
            if (safeItems.length) {
              const cleaned = await ctx.cleaner.clean({ items: safeItems });
              emitScan(plan, {
                planId: plan.id,
                planName: plan.name,
                autoCleaned: true,
                cleaned: cleaned.cleaned,
                freedBytes: cleaned.freedBytes,
                recycledBytes: cleaned.recycledBytes,
                mode: cleaned.mode,
                ...catchup ? { catchup: true } : {}
              }, runAt);
            }
          }
        }
        markRun(plan.id);
      } catch (error) {
        emitScan(plan, { planId: plan.id, planName: plan.name, error: errorMessage(error) });
      }
    };
    const enqueue = (work) => {
      queue = queue.then(async () => {
        if (!active) return;
        await work();
      }).catch(() => {
      });
    };
    const enqueuePlans = (items) => {
      if (!items.length) return;
      enqueue(async () => {
        for (const item of items) {
          if (!active) return;
          await runPlan(item.plan, item.catchup);
        }
      });
    };
    ctx.on("scheduler/run", (planId) => {
      const targets = plans().filter((plan) => !planId || plan.id === planId);
      enqueuePlans(targets.map((plan) => ({ plan, catchup: false })));
    });
    ctx.on("scheduler/authorize", (patch, done) => {
      const target = patch.planId ?? plans()[0]?.id;
      if (!target) return;
      const current = plans().find((plan) => plan.id === target);
      if (!current) return;
      const effective = {
        ...current,
        enabled: true,
        mode: "clean",
        everyMinutes: clampEveryMinutes(patch.everyMinutes ?? current.everyMinutes),
        // taskIds 先归一（trim/去重），保证指纹与运行时读到的计划范围一致
        taskIds: Array.isArray(patch.taskIds) ? normalizeTaskIds(patch.taskIds) : current.taskIds
      };
      const finish = (hash) => {
        effective.authorizedHash = hash;
        const next = {
          ...config,
          plans: plans().map((plan) => plan.id === target ? effective : plan),
          enabled: false,
          mode: "scan",
          authorizedHash: ""
        };
        if (typeof done === "function") done(next);
        return next;
      };
      const hashOrPromise = rulesHash(ctx, effective);
      return isThenable(hashOrPromise) ? hashOrPromise.then(finish) : finish(hashOrPromise);
    });
    ctx.on("scheduler/revoke", (planId, done) => {
      const next = {
        ...config,
        plans: plans().map((plan) => (planId ? plan.id === planId : true) ? { ...plan, mode: "scan", authorizedHash: "" } : plan),
        mode: "scan",
        authorizedHash: ""
      };
      if (typeof done === "function") done(next);
      return next;
    });
    ctx.effect(() => {
      let catchupDone = false;
      let catchupTimer;
      let fallbackTimer;
      const runCatchup = () => {
        if (catchupDone) return;
        catchupDone = true;
        if (catchupTimer) {
          clearTimeout(catchupTimer);
          catchupTimer = void 0;
        }
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = void 0;
        }
        enqueue(async () => {
          const missed = startupCatchupPlans(plans(), readLastRuns(), Date.now()).filter((item) => tasksReady(item.plan));
          if (!missed.length) return;
          ctx.logger.info("\u542F\u52A8\u8865\u8DD1\uFF1A%d \u4E2A\u8BA1\u5212\u5DF2\u9519\u8FC7\uFF0C\u7ACB\u5373\u8865\u8DD1\u4E00\u6B21", missed.length);
          for (const item of missed) {
            if (!active) return;
            await runPlan(item.plan, true);
          }
        });
      };
      const scheduleCatchup = () => {
        if (catchupDone) return;
        if (catchupTimer) clearTimeout(catchupTimer);
        catchupTimer = setTimeout(runCatchup, CATCHUP_DEBOUNCE_MS);
      };
      const timer = setInterval(() => {
        enqueue(async () => {
          const due = collectDuePlans(plans(), readLastRuns(), Date.now());
          for (const item of due) {
            if (!active) return;
            await runPlan(item.plan, item.catchup);
          }
        });
      }, CHECK_INTERVAL_MS);
      const offChanged = ctx.on("plugins/changed", scheduleCatchup);
      scheduleCatchup();
      fallbackTimer = setTimeout(runCatchup, CATCHUP_FALLBACK_MS);
      return () => {
        active = false;
        clearInterval(timer);
        if (catchupTimer) clearTimeout(catchupTimer);
        if (fallbackTimer) clearTimeout(fallbackTimer);
        if (typeof offChanged === "function") offChanged();
      };
    });
    ctx.logger.info("\u5B9A\u65F6\u4EFB\u52A1\u5DF2\u52A0\u8F7D\uFF1A%d \u4E2A\u8BA1\u5212\uFF08\u4EC5\u5E94\u7528\u8FD0\u884C\u671F\u95F4\u751F\u6548\uFF09", plans().length);
  }
});

// packages/plugins/scheduler/src/worker-entry.ts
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
