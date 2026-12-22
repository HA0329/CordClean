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
function isAbsolutePath(input) {
  const path2 = normalizePath(input);
  if (!path2) return false;
  if (/^[a-zA-Z]:\\/.test(path2)) return true;
  if (!path2.startsWith("\\\\")) return false;
  if (path2.startsWith("\\\\?\\") || path2.startsWith("\\\\.\\")) return false;
  return path2.slice(2).split("\\").filter(Boolean).length >= 2;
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
async function exists(path2) {
  try {
    await fs.lstat(toLongPath(path2));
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

// packages/plugins/shortcuts/src/index.ts
var import_schemastery = __toESM(require_lib2(), 1);
import { promises as fs2 } from "node:fs";
import path from "node:path";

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
  asOf: "v0.36.2.4",
  version: "0.36.2.4",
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
    testFiles: 164,
    testCases: 1314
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

// packages/plugins/shortcuts/src/lnk.ts
var HEADER_SIZE = 76;
var LINK_FLAGS_OFFSET = 20;
var LINK_CLSID = Buffer.from([
  1,
  20,
  2,
  0,
  0,
  0,
  0,
  0,
  192,
  0,
  0,
  0,
  0,
  0,
  0,
  70
]);
var FLAG_HAS_LINK_TARGET_ID_LIST = 1 << 0;
var FLAG_HAS_LINK_INFO = 1 << 1;
var FLAG_HAS_NAME = 1 << 2;
var FLAG_IS_UNICODE = 1 << 7;
var FLAG_HAS_DARWIN_ID = 1 << 11;
var DARWIN_BLOCK_PREFIX = Buffer.from([20, 3, 0, 0, 6, 0, 0, 160]);
var LINK_INFO_HEADER_SIZE_ANSI = 28;
var LINK_INFO_HEADER_SIZE_UNICODE = 36;
var LINK_INFO_FLAG_LOCAL_BASE_PATH = 1;
var URL_PREFIXES = ["http://", "https://", "ftp://", "mailto:"];
function readUInt32(buffer, offset) {
  if (offset < 0 || offset + 4 > buffer.length) return void 0;
  return buffer.readUInt32LE(offset);
}
function readUInt16(buffer, offset) {
  if (offset < 0 || offset + 2 > buffer.length) return void 0;
  return buffer.readUInt16LE(offset);
}
function readUtf16z(buffer, start, end) {
  if (start < 0 || start + 1 >= end) return void 0;
  let text = "";
  for (let cursor = start; cursor + 1 < end; cursor += 2) {
    const unit = buffer.readUInt16LE(cursor);
    if (unit === 0) break;
    text += String.fromCharCode(unit);
  }
  return text;
}
function readAnsiZ(buffer, start, end) {
  if (start < 0 || start >= end) return void 0;
  let cursor = start;
  while (cursor < end && buffer[cursor] !== 0) cursor++;
  const bytes = buffer.subarray(start, cursor);
  for (const byte of bytes) {
    if (byte > 127) return void 0;
  }
  return bytes.toString("latin1");
}
function parseLinkInfo(buffer, offset) {
  const size = readUInt32(buffer, offset);
  const headerSize = readUInt32(buffer, offset + 4);
  const flags = readUInt32(buffer, offset + 8);
  if (size === void 0 || headerSize === void 0 || flags === void 0) return void 0;
  if (headerSize < LINK_INFO_HEADER_SIZE_ANSI || size < headerSize) return void 0;
  const end = offset + size;
  if (end > buffer.length) return void 0;
  const hasUnicodeOffsets = headerSize >= LINK_INFO_HEADER_SIZE_UNICODE;
  const field = (fieldOffset) => readUInt32(buffer, offset + fieldOffset) ?? 0;
  const localBasePathOffset = field(16);
  const commonPathSuffixOffset = field(24);
  const localBasePathOffsetUnicode = hasUnicodeOffsets ? field(28) : 0;
  const commonPathSuffixOffsetUnicode = hasUnicodeOffsets ? field(32) : 0;
  const pick = (unicodeOffset, ansiOffset) => {
    if (unicodeOffset) {
      const text = readUtf16z(buffer, offset + unicodeOffset, end);
      if (text) return text;
    }
    if (ansiOffset) return readAnsiZ(buffer, offset + ansiOffset, end);
    return "";
  };
  const base = pick(localBasePathOffsetUnicode, localBasePathOffset);
  const suffix = pick(commonPathSuffixOffsetUnicode, commonPathSuffixOffset);
  if (base === void 0 || suffix === void 0) return void 0;
  const hasLocalBasePath = (flags & LINK_INFO_FLAG_LOCAL_BASE_PATH) !== 0;
  return { base: hasLocalBasePath ? base : "", suffix };
}
function joinTarget(base, suffix) {
  if (!base) return suffix;
  if (!suffix) return base;
  const separator = base.endsWith("\\") || base.endsWith("/") ? "" : "\\";
  return base + separator + suffix;
}
function isUrlTarget(target) {
  const lower = target.trim().toLowerCase();
  return URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}
function isShellTarget(target) {
  const lower = target.trim().toLowerCase();
  return lower.startsWith("shell:") || lower.startsWith("::{");
}
function hasDarwinDataBlock(buffer) {
  if (buffer.length <= HEADER_SIZE) return false;
  return buffer.indexOf(DARWIN_BLOCK_PREFIX, HEADER_SIZE) !== -1;
}
function parseLnkTarget(buffer) {
  const flags = { hasLinkTargetIdList: false, hasLinkInfo: false, hasName: false };
  let advertised = false;
  const finish = (kind2, target) => ({ kind: kind2, target, flags, advertised });
  try {
    if (!Buffer.isBuffer(buffer) || buffer.length < HEADER_SIZE) return finish("unknown");
    if (readUInt32(buffer, 0) !== HEADER_SIZE) return finish("unknown");
    if (!buffer.subarray(4, 20).equals(LINK_CLSID)) return finish("unknown");
    const linkFlags = readUInt32(buffer, LINK_FLAGS_OFFSET);
    if (linkFlags === void 0) return finish("unknown");
    flags.hasLinkTargetIdList = (linkFlags & FLAG_HAS_LINK_TARGET_ID_LIST) !== 0;
    flags.hasLinkInfo = (linkFlags & FLAG_HAS_LINK_INFO) !== 0;
    flags.hasName = (linkFlags & FLAG_HAS_NAME) !== 0;
    advertised = (linkFlags & FLAG_HAS_DARWIN_ID) !== 0 || hasDarwinDataBlock(buffer);
    let cursor = HEADER_SIZE;
    if (flags.hasLinkTargetIdList) {
      const idListSize = readUInt16(buffer, cursor);
      if (idListSize === void 0 || idListSize < 2) return finish("unknown");
      cursor += 2 + idListSize;
      if (cursor > buffer.length) return finish("unknown");
    }
    let target = "";
    if (flags.hasLinkInfo) {
      const paths = parseLinkInfo(buffer, cursor);
      if (!paths) return finish("unknown");
      target = joinTarget(paths.base, paths.suffix);
    }
    if (target) {
      if (isUrlTarget(target)) return finish("url", target);
      if (isShellTarget(target)) return finish("shell", target);
      return finish("file", target);
    }
    if (flags.hasLinkTargetIdList && !flags.hasLinkInfo) return finish("shell");
    return finish("unknown");
  } catch {
    return finish("unknown");
  }
}

// packages/plugins/shortcuts/src/url.ts
var URL_LINE_PATTERN = /^URL\s*=/i;
var SCHEME_PATTERN = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;
function decodeText(content) {
  if (typeof content === "string") return content;
  if (content.length >= 2 && content[0] === 255 && content[1] === 254) {
    return content.subarray(2).toString("utf16le");
  }
  const text = content.toString("utf8");
  if (text.includes("\uFFFD")) return void 0;
  return text.replace(/^\uFEFF/, "");
}
function parseFileUrl(value) {
  const rest = value.slice("file:".length);
  let host = "";
  let pathPart = rest;
  if (rest.startsWith("//")) {
    const after = rest.slice(2);
    const slash = after.indexOf("/");
    host = slash === -1 ? after : after.slice(0, slash);
    pathPart = slash === -1 ? "" : after.slice(slash);
  }
  let decodedHost;
  let decodedPath;
  try {
    decodedHost = decodeURIComponent(host);
    decodedPath = decodeURIComponent(pathPart);
  } catch {
    return { kind: "unknown", target: "" };
  }
  if (decodedHost.includes("\0") || decodedPath.includes("\0")) return { kind: "unknown", target: "" };
  if (decodedHost && decodedHost.toLowerCase() !== "localhost") {
    return { kind: "file", target: `\\\\${decodedHost}${decodedPath.replace(/\//g, "\\")}` };
  }
  let local = decodedPath.replace(/\//g, "\\");
  if (/^\\[a-zA-Z]:/.test(local)) local = local.slice(1);
  return { kind: "file", target: local };
}
function parseInternetShortcut(content) {
  const text = decodeText(content);
  if (text === void 0) return { kind: "unknown", target: "" };
  let urlValue = "";
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!URL_LINE_PATTERN.test(trimmed)) continue;
    urlValue = trimmed.slice(trimmed.indexOf("=") + 1).trim();
    break;
  }
  if (!urlValue) return { kind: "unknown", target: "" };
  if (/^file:/i.test(urlValue)) return parseFileUrl(urlValue);
  const scheme = SCHEME_PATTERN.exec(urlValue)?.[1]?.toLowerCase();
  if (scheme) return { kind: "url", target: urlValue };
  return { kind: "unknown", target: urlValue };
}

// packages/plugins/shortcuts/src/index.ts
var MAX_LNK_BYTES = 1024 * 1024;
var MAX_URL_BYTES = 64 * 1024;
var MAX_SCAN_DEPTH = 6;
var MAX_ENTRIES = 2e4;
var Config = import_schemastery.default.object({
  includeStartup: import_schemastery.default.boolean().default(false).description("\u540C\u65F6\u68C0\u67E5\u300C\u542F\u52A8\u300D\u6587\u4EF6\u5939\u4E2D\u7684\u5FEB\u6377\u65B9\u5F0F\uFF08\u9ED8\u8BA4\u6392\u9664\uFF1A\u542F\u52A8\u9879\u7531\u542F\u52A8\u9879\u7BA1\u7406\u63D2\u4EF6\u8D1F\u8D23\uFF09"),
  includeDesktop: import_schemastery.default.boolean().default(true).description("\u68C0\u67E5\u684C\u9762\u4E0A\u7684\u5FEB\u6377\u65B9\u5F0F\uFF08\u5F53\u524D\u7528\u6237\u684C\u9762 + \u516C\u5171\u684C\u9762\uFF09")
});
function candidateDirs(env, config) {
  const list = [
    path.join(env.appData, "Microsoft", "Windows", "Start Menu", "Programs"),
    path.join(env.programData, "Microsoft", "Windows", "Start Menu", "Programs")
  ];
  if (config.includeDesktop) {
    const publicRoot = env.get("PUBLIC") || `${env.systemDrive}\\Users\\Public`;
    list.push(path.join(env.userProfile, "Desktop"));
    list.push(path.join(publicRoot, "Desktop"));
  }
  list.push(path.join(env.appData, "Microsoft", "Internet Explorer", "Quick Launch"));
  return list;
}
function shouldEnter(dir, includeStartup) {
  const name2 = dir.slice(dir.lastIndexOf("\\") + 1).toLowerCase();
  if (name2 === "windows apps") return false;
  if (!includeStartup && name2 === "startup") return false;
  return true;
}
function expandEnv(input, env) {
  let unresolved = false;
  const value = input.replace(/%([^%]+)%/g, (_all, name2) => {
    const found = env.get(String(name2));
    if (found === void 0) {
      unresolved = true;
      return "";
    }
    return found;
  });
  return { value, unresolved };
}
var DRIVE_ROOT_PATTERN = /^[a-zA-Z]:\\$/;
async function defaultExists(target) {
  if (!DRIVE_ROOT_PATTERN.test(target)) return exists(target);
  try {
    await fs2.stat(target);
    return true;
  } catch {
    return false;
  }
}
var APP_FOLDER_PATTERN = /^shell:AppsFolder(\\|$)/i;
var WINDOWS_APPS_PATTERN = /\\WindowsApps(\\|$)/i;
function isUwpShellTarget(target) {
  return APP_FOLDER_PATTERN.test(target.trim());
}
function isWindowsAppsTarget(target) {
  return WINDOWS_APPS_PATTERN.test(target);
}
async function classifyFileTarget(rawTarget, env, targetExists) {
  const expanded = expandEnv(rawTarget, env);
  if (expanded.unresolved) return { verdict: "skip", reason: "unresolved-env", target: rawTarget };
  const raw = expanded.value.trim();
  if (!raw) return { verdict: "skip", reason: "empty-target", target: "" };
  if (/^shell:/i.test(raw) || /^::\{/.test(raw)) {
    return { verdict: "skip", reason: isUwpShellTarget(raw) ? "uwp" : "shell", target: raw };
  }
  if (isUrlTarget(raw)) return { verdict: "skip", reason: "url", target: raw };
  if (/^\\\\/.test(raw) || /^\/\//.test(raw)) return { verdict: "skip", reason: "network", target: raw };
  const target = normalizePath(raw);
  if (!isAbsolutePath(target)) return { verdict: "skip", reason: "relative-target", target };
  if (isWindowsAppsTarget(target)) return { verdict: "skip", reason: "uwp", target };
  const drive = driveOf(target);
  if (!drive) return { verdict: "skip", reason: "network", target };
  if (!await targetExists(`${drive}\\`)) return { verdict: "skip", reason: "offline-drive", target };
  if (await targetExists(target)) return { verdict: "skip", reason: "target-exists", target };
  return { verdict: "broken", reason: "missing-target", target };
}
async function classifyShortcut(options) {
  const targetExists = options.exists ?? defaultExists;
  const parsed2 = parseLnkTarget(options.buffer);
  const base = {
    lnkPath: options.lnkPath,
    verdict: "skip",
    reason: "unknown",
    kind: parsed2.kind,
    target: parsed2.target ?? ""
  };
  if (parsed2.advertised) return { ...base, reason: "advertised" };
  if (parsed2.kind === "url") return { ...base, reason: "url" };
  if (parsed2.kind === "shell") return { ...base, reason: isUwpShellTarget(base.target) ? "uwp" : "shell" };
  if (parsed2.kind !== "file" || !parsed2.target) return { ...base, reason: "unknown" };
  return { ...base, ...await classifyFileTarget(parsed2.target, options.env, targetExists) };
}
async function classifyInternetShortcut(options) {
  const targetExists = options.exists ?? defaultExists;
  const parsed2 = parseInternetShortcut(options.content);
  const base = {
    lnkPath: options.urlPath,
    verdict: "skip",
    reason: "unknown",
    kind: parsed2.kind,
    target: parsed2.target
  };
  if (parsed2.kind === "url") return { ...base, reason: "url" };
  if (parsed2.kind !== "file" || !parsed2.target) return { ...base, reason: "unknown" };
  return { ...base, ...await classifyFileTarget(parsed2.target, options.env, targetExists) };
}
async function scanDirectory(sink, dir, options, targetExists, stats) {
  let incompleteReason;
  let completed = false;
  let rootStat;
  try {
    rootStat = await fs2.lstat(toLongPath(dir));
  } catch (error) {
    const code = error.code;
    sink.reportRoot?.(dir, code === "ENOENT" || code === "ENOTDIR" ? "unsupported" : "inaccessible", `\u5FEB\u6377\u65B9\u5F0F\u626B\u63CF\u6839\u4E0D\u53EF\u7528\uFF1A${errorMessage(error)}`);
    if (code !== "ENOENT" && code !== "ENOTDIR") {
      incompleteReason = `\u626B\u63CF\u6839\u65E0\u6CD5\u8BBF\u95EE\uFF1A${errorMessage(error)}`;
      sink.markIncomplete?.(incompleteReason, dir);
      sink.addError({ path: dir, message: incompleteReason, code });
    }
    return;
  }
  if (rootStat.isSymbolicLink()) {
    sink.reportRoot?.(dir, "excluded", "\u5FEB\u6377\u65B9\u5F0F\u626B\u63CF\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
    sink.markExcluded?.(dir, "\u5FEB\u6377\u65B9\u5F0F\u626B\u63CF\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
    return;
  }
  if (!rootStat.isDirectory()) {
    sink.reportRoot?.(dir, "unsupported", "\u5FEB\u6377\u65B9\u5F0F\u626B\u63CF\u6839\u4E0D\u662F\u76EE\u5F55");
    return;
  }
  sink.reportRoot?.(dir, "incomplete", "\u5FEB\u6377\u65B9\u5F0F\u76EE\u5F55\u626B\u63CF\u8FDB\u884C\u4E2D");
  try {
    for await (const entry of walk(dir, {
      maxDepth: MAX_SCAN_DEPTH,
      maxEntries: options.maxEntries ?? MAX_ENTRIES,
      signal: options.signal,
      shouldEnter: (target) => {
        const should = shouldEnter(target, options.includeStartup);
        if (!should) sink.markExcluded?.(target, "\u542F\u52A8\u76EE\u5F55/\u5FEB\u6377\u65B9\u5F0F\u76EE\u5F55\u8FC7\u6EE4\u89C4\u5219");
        return should;
      },
      onError: (target, error) => {
        incompleteReason = `\u5FEB\u6377\u65B9\u5F0F\u76EE\u5F55\u8BFB\u53D6\u5931\u8D25\uFF1A${errorMessage(error)}`;
        sink.markIncomplete?.(incompleteReason, target);
        sink.addError({ path: target, message: errorMessage(error) });
      },
      onSkip: (target, reason) => {
        if (reason === "link") sink.markExcluded?.(target, "\u7B26\u53F7\u94FE\u63A5/\u8054\u63A5\u70B9\u4E0D\u8DDF\u968F\u626B\u63CF");
        else {
          incompleteReason = reason === "max-depth" ? `\u5FEB\u6377\u65B9\u5F0F\u626B\u63CF\u8FBE\u5230\u6700\u5927\u6DF1\u5EA6 ${MAX_SCAN_DEPTH}` : `\u5FEB\u6377\u65B9\u5F0F\u626B\u63CF\u8FBE\u5230\u6761\u76EE\u4E0A\u9650 ${options.maxEntries ?? MAX_ENTRIES}`;
          sink.markIncomplete?.(incompleteReason, target);
        }
      }
    })) {
      sink.throwIfAborted();
      if (entry.isDirectory) continue;
      const name2 = entry.name.toLowerCase();
      const isLnk = name2.endsWith(".lnk");
      const isUrl = name2.endsWith(".url");
      if (!isLnk && !isUrl) continue;
      const maxBytes = isLnk ? MAX_LNK_BYTES : MAX_URL_BYTES;
      if (entry.size > maxBytes) {
        stats.tooLarge++;
        incompleteReason = `\u5FEB\u6377\u65B9\u5F0F\u6587\u4EF6\u8D85\u8FC7\u89E3\u6790\u5927\u5C0F\u4E0A\u9650\uFF1A${entry.path}`;
        sink.markIncomplete?.(incompleteReason, dir);
        continue;
      }
      let buffer;
      try {
        buffer = await fs2.readFile(toLongPath(entry.path));
      } catch (error) {
        incompleteReason = `\u5FEB\u6377\u65B9\u5F0F\u8BFB\u53D6\u5931\u8D25\uFF1A${errorMessage(error)}`;
        sink.markIncomplete?.(incompleteReason, entry.path);
        sink.addError({ path: entry.path, message: `\u8BFB\u53D6\u5FEB\u6377\u65B9\u5F0F\u5931\u8D25\uFF1A${errorMessage(error)}` });
        continue;
      }
      if (buffer.length > maxBytes) {
        stats.tooLarge++;
        incompleteReason = `\u5FEB\u6377\u65B9\u5F0F\u6587\u4EF6\u8D85\u8FC7\u89E3\u6790\u5927\u5C0F\u4E0A\u9650\uFF1A${entry.path}`;
        sink.markIncomplete?.(incompleteReason, dir);
        continue;
      }
      const result = isLnk ? await classifyShortcut({ buffer, lnkPath: entry.path, env: options.env, exists: targetExists }) : await classifyInternetShortcut({
        content: buffer,
        urlPath: entry.path,
        env: options.env,
        exists: targetExists
      });
      if (result.verdict === "skip") {
        stats.skipped[result.reason] = (stats.skipped[result.reason] ?? 0) + 1;
        if (result.reason === "unknown" || result.reason === "unresolved-env") {
          incompleteReason = `\u5FEB\u6377\u65B9\u5F0F\u76EE\u6807\u65E0\u6CD5\u53EF\u9760\u89E3\u6790\uFF08${result.reason}\uFF09\uFF1A${entry.path}`;
          sink.markIncomplete?.(incompleteReason, dir);
        } else if (result.reason !== "target-exists") {
          sink.markExcluded?.(entry.path, `\u76EE\u6807\u7C7B\u578B\u4E0D\u7EB3\u5165\u5931\u6548\u5224\u5B9A\uFF1A${result.reason}`);
        }
        continue;
      }
      sink.throwIfAborted();
      stats.broken++;
      sink.emit({
        path: entry.path,
        kind: "file",
        size: entry.size,
        risk: "risky",
        defaultSelected: false,
        note: `\u76EE\u6807\u4E0D\u5B58\u5728\uFF1A${result.target}`,
        meta: { target: result.target, action: "delete" }
      });
    }
    completed = true;
  } finally {
    sink.reportRoot?.(dir, completed && !incompleteReason ? "scanned" : "incomplete", incompleteReason);
  }
}
async function scanShortcutDirs(sink, options) {
  const targetExists = options.exists ?? defaultExists;
  const stats = { broken: 0, skipped: {}, tooLarge: 0 };
  for (const dir of options.dirs) {
    sink.throwIfAborted();
    await scanDirectory(sink, dir, options, targetExists, stats);
  }
  return stats;
}
var index_default = defineCleanerPlugin({
  name: "shortcuts",
  version: "2.0.0",
  description: "\u6E05\u7406\u5F00\u59CB\u83DC\u5355\u3001\u684C\u9762\u4E0E\u5FEB\u901F\u542F\u52A8\u680F\u4E2D\u6307\u5411\u5DF2\u5220\u9664\u7A0B\u5E8F\u7684\u5931\u6548\u5FEB\u6377\u65B9\u5F0F\uFF08.lnk \u6B7B\u94FE\u3001\u6307\u5411\u672C\u5730\u6587\u4EF6\u7684\u5931\u6548 .url\uFF09",
  inject: ["cleaner", "pathPolicy", "system"],
  Config,
  async setup(ctx, config) {
    const env = ctx.system.env;
    const settings = {
      includeStartup: config?.includeStartup ?? false,
      includeDesktop: config?.includeDesktop ?? true
    };
    const dirs = candidateDirs(env, settings);
    for (const dir of dirs) {
      if (!await exists(dir)) continue;
      ctx.effect(() => ctx.pathPolicy.addRoot(dir, "shortcuts"));
    }
    ctx.effect(
      () => ctx.cleaner.define({
        id: "broken-shortcuts",
        name: "\u5931\u6548\u5FEB\u6377\u65B9\u5F0F",
        description: "\u68C0\u67E5\u5F00\u59CB\u83DC\u5355\u3001\u684C\u9762\u4E0E\u5FEB\u901F\u542F\u52A8\u680F\u4E2D\u7684 .lnk/.url\uFF0C\u627E\u51FA\u76EE\u6807\u5DF2\u4E0D\u5B58\u5728\u7684\u6B7B\u94FE",
        category: "apps",
        risk: "risky",
        icon: "link",
        defaultSelected: false,
        requiresAdmin: false,
        estimatedMs: 2e3,
        targets: dirs,
        tips: [
          "\u53EA\u5220\u9664 .lnk/.url \u5FEB\u6377\u65B9\u5F0F\u6587\u4EF6\u672C\u8EAB\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u5B83\u6307\u5411\u7684\u7A0B\u5E8F\u6216\u6587\u4EF6",
          "\u7F51\u7EDC\u5730\u5740\u3001UNC \u7F51\u7EDC\u8DEF\u5F84\u3001\u79BB\u7EBF\u78C1\u76D8\u4E0E\u300C\u6B64\u7535\u8111/\u56DE\u6536\u7AD9\u300D\u7B49\u7CFB\u7EDF\u5165\u53E3\u4E00\u5F8B\u8DF3\u8FC7\uFF0C\u4E0D\u505A\u5224\u5B9A",
          "MSI \u5E7F\u544A\u5F0F\u5FEB\u6377\u65B9\u5F0F\u4E0E UWP/Store \u5E94\u7528\u5165\u53E3\uFF08shell:AppsFolder\uFF09\u7531\u7CFB\u7EDF\u7BA1\u7406\uFF0C\u4E00\u5F8B\u8DF3\u8FC7",
          "\u300C\u542F\u52A8\u300D\u6587\u4EF6\u5939\u9ED8\u8BA4\u4E0D\u626B\u63CF\uFF0C\u907F\u514D\u4E0E\u542F\u52A8\u9879\u7BA1\u7406\u63D2\u4EF6\u91CD\u590D"
        ],
        async scan(scan) {
          const stats = await scanShortcutDirs(scan, {
            dirs,
            includeStartup: settings.includeStartup,
            env: scan.env,
            signal: scan.signal
          });
          const skipped = Object.entries(stats.skipped).map(([reason, count]) => `${reason}:${count}`).join(" ");
          scan.logger.debug(
            `\u5931\u6548\u5FEB\u6377\u65B9\u5F0F\uFF1A\u53D1\u73B0 ${stats.broken} \u4E2A\u5931\u6548\u9879\uFF08.lnk \u6B7B\u94FE / \u5931\u6548 .url\uFF09` + (skipped ? `\uFF0C\u8DF3\u8FC7 ${skipped}` : "") + (stats.tooLarge ? `\uFF0C\u8D85\u5927\u6587\u4EF6 ${stats.tooLarge}` : "")
          );
        }
      })
    );
  }
});

// packages/plugins/shortcuts/src/worker-entry.ts
var name = "shortcuts";
var version = "2.0.0";
var kind = "cleaner";
var inject = ["cleaner", "pathPolicy", "system"];
var description = "\u6E05\u7406\u5F00\u59CB\u83DC\u5355\u3001\u684C\u9762\u4E0E\u5FEB\u901F\u542F\u52A8\u680F\u4E2D\u6307\u5411\u5DF2\u5220\u9664\u7A0B\u5E8F\u7684\u5931\u6548\u5FEB\u6377\u65B9\u5F0F\uFF08.lnk \u6B7B\u94FE\u3001\u6307\u5411\u672C\u5730\u6587\u4EF6\u7684\u5931\u6548 .url\uFF09";
function Config2(raw) {
  const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    includeStartup: input.includeStartup === true,
    includeDesktop: input.includeDesktop !== false
  };
}
async function apply(ctx, rawConfig) {
  const config = Config2(rawConfig);
  const env = ctx.system.env;
  const dirs = candidateDirs(env, config);
  for (const dir of dirs) {
    if (!await exists(dir)) continue;
    ctx.effect(() => ctx.pathPolicy.addRoot(dir, "shortcuts"));
  }
  ctx.effect(
    () => ctx.cleaner.define({
      id: "broken-shortcuts",
      name: "\u5931\u6548\u5FEB\u6377\u65B9\u5F0F",
      description: "\u68C0\u67E5\u5F00\u59CB\u83DC\u5355\u3001\u684C\u9762\u4E0E\u5FEB\u901F\u542F\u52A8\u680F\u4E2D\u7684 .lnk/.url\uFF0C\u627E\u51FA\u76EE\u6807\u5DF2\u4E0D\u5B58\u5728\u7684\u6B7B\u94FE",
      category: "apps",
      risk: "risky",
      icon: "link",
      defaultSelected: false,
      requiresAdmin: false,
      estimatedMs: 2e3,
      targets: dirs,
      tips: [
        "\u53EA\u5220\u9664 .lnk/.url \u5FEB\u6377\u65B9\u5F0F\u6587\u4EF6\u672C\u8EAB\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u5B83\u6307\u5411\u7684\u7A0B\u5E8F\u6216\u6587\u4EF6",
        "\u7F51\u7EDC\u5730\u5740\u3001UNC \u7F51\u7EDC\u8DEF\u5F84\u3001\u79BB\u7EBF\u78C1\u76D8\u4E0E\u300C\u6B64\u7535\u8111/\u56DE\u6536\u7AD9\u300D\u7B49\u7CFB\u7EDF\u5165\u53E3\u4E00\u5F8B\u8DF3\u8FC7\uFF0C\u4E0D\u505A\u5224\u5B9A",
        "MSI \u5E7F\u544A\u5F0F\u5FEB\u6377\u65B9\u5F0F\u4E0E UWP/Store \u5E94\u7528\u5165\u53E3\uFF08shell:AppsFolder\uFF09\u7531\u7CFB\u7EDF\u7BA1\u7406\uFF0C\u4E00\u5F8B\u8DF3\u8FC7",
        "\u300C\u542F\u52A8\u300D\u6587\u4EF6\u5939\u9ED8\u8BA4\u4E0D\u626B\u63CF\uFF0C\u907F\u514D\u4E0E\u542F\u52A8\u9879\u7BA1\u7406\u63D2\u4EF6\u91CD\u590D"
      ],
      async scan(scan) {
        const stats = await scanShortcutDirs(scan, {
          dirs,
          includeStartup: config.includeStartup,
          env: scan.env,
          signal: scan.signal
        });
        const skipped = Object.entries(stats.skipped).map(([reason, count]) => `${reason}:${count}`).join(" ");
        scan.logger.debug(
          `\u5931\u6548\u5FEB\u6377\u65B9\u5F0F\uFF1A\u53D1\u73B0 ${stats.broken} \u4E2A\u5931\u6548\u9879\uFF08.lnk \u6B7B\u94FE / \u5931\u6548 .url\uFF09` + (skipped ? `\uFF0C\u8DF3\u8FC7 ${skipped}` : "") + (stats.tooLarge ? `\uFF0C\u8D85\u5927\u6587\u4EF6 ${stats.tooLarge}` : "")
        );
      }
    })
  );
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
