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

// packages/plugins/startup/src/index.ts
var import_schemastery = __toESM(require_lib2(), 1);
import { promises as fs3 } from "node:fs";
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
function ellipsis(input, max = 80) {
  if (input.length <= max) return input;
  const keep = Math.max(4, Math.floor((max - 3) / 2));
  return input.slice(0, keep) + "..." + input.slice(input.length - keep);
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

// packages/utils/src/proc.ts
import { execFile } from "node:child_process";
import { promises as fs2 } from "node:fs";
import { promisify } from "node:util";
function registryBrokerBridge() {
  const bridge = globalThis.__cordcleanRegistryBroker;
  return bridge && typeof bridge.call === "function" ? bridge : void 0;
}
var execFileAsync = promisify(execFile);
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
  await fs2.mkdir(dir, { recursive: true });
}
async function regExport(key, file) {
  const result = await reg(["export", key, file, "/y"]);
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

// packages/plugins/startup/src/index.ts
var COMMAND_NOTE_MAX = 120;
var MAX_SCHEDULED_TASKS = 500;
var REG_CONCURRENCY = 4;
var TASK_STATE_NAMES = {
  "0": "\u672A\u77E5",
  "1": "\u5DF2\u7981\u7528",
  "2": "\u6392\u961F\u4E2D",
  "3": "\u5C31\u7EEA",
  "4": "\u8FD0\u884C\u4E2D"
};
var defaultCommandRunner = (file, args, options) => runCommand(file, args, options);
var ACCESS_DENIED_PATTERN = /access is denied|access denied|拒绝访问|访问被拒绝|没有足够的权限|0x80070005/i;
var TARGET_NOT_FOUND_PATTERN = /cannot find|unable to find|找不到|不存在|does not exist|no such task|not exist/i;
function normalizeTaskPath(raw) {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) return "\\";
  const unified = text.replace(/\//g, "\\");
  const leading = unified.startsWith("\\") ? unified : `\\${unified}`;
  return leading.endsWith("\\") ? leading : `${leading}\\`;
}
function scheduledTaskFullName(ref) {
  const name2 = typeof ref.taskName === "string" ? ref.taskName.trim() : "";
  return `${normalizeTaskPath(ref.taskPath)}${name2}`;
}
function isProtectedScheduledTask(ref) {
  const taskPath = normalizeTaskPath(ref.taskPath).toLowerCase();
  return taskPath === "\\microsoft\\windows\\" || taskPath.startsWith("\\microsoft\\windows\\");
}
function scheduledTaskRefFromItem(item) {
  const meta = item.meta ?? {};
  const taskName = typeof meta.taskName === "string" ? meta.taskName.trim() : "";
  if (taskName) return { taskName, taskPath: normalizeTaskPath(meta.taskPath) };
  const fullFromMeta = typeof meta.taskFullName === "string" ? meta.taskFullName.trim() : "";
  const fullFromPath = item.path.startsWith("task:") ? item.path.slice("task:".length).trim() : "";
  const full = fullFromMeta || fullFromPath;
  if (!full) return void 0;
  const index = full.lastIndexOf("\\");
  const name2 = index >= 0 ? full.slice(index + 1) : full;
  if (!name2) return void 0;
  return { taskName: name2, taskPath: index >= 0 ? normalizeTaskPath(full.slice(0, index + 1)) : "\\" };
}
function readableSchtasksError(result, taskName) {
  const detail = [result.stderr, result.stdout].map((part) => part.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ");
  const snippet = detail ? ellipsis(detail, 200) : `\u9000\u51FA\u7801 ${result.code}`;
  if (ACCESS_DENIED_PATTERN.test(detail)) {
    return `\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF1A\u4FEE\u6539\u8BA1\u5212\u4EFB\u52A1\u300C${taskName}\u300D\u88AB\u62D2\u7EDD\uFF08${snippet}\uFF09\u3002\u8BF7\u4EE5\u7BA1\u7406\u5458\u8EAB\u4EFD\u91CD\u65B0\u8FD0\u884C CordClean \u540E\u91CD\u8BD5`;
  }
  if (TARGET_NOT_FOUND_PATTERN.test(detail)) {
    return `\u8BA1\u5212\u4EFB\u52A1\u4E0D\u5B58\u5728\u6216\u5DF2\u88AB\u5220\u9664\uFF1A\u300C${taskName}\u300D\uFF0C\u53EF\u80FD\u5DF2\u88AB\u7CFB\u7EDF\u6216\u5176\u4ED6\u5DE5\u5177\u79FB\u9664`;
  }
  return `\u4FEE\u6539\u8BA1\u5212\u4EFB\u52A1\u300C${taskName}\u300D\u5931\u8D25\uFF08\u9000\u51FA\u7801 ${result.code}\uFF09\uFF1A${snippet}`;
}
async function changeScheduledTaskState(runner, ref, action, options = {}) {
  const taskName = scheduledTaskFullName(ref);
  if (!ref.taskName || !ref.taskName.trim()) {
    return { ok: false, taskName, error: "\u65E0\u6CD5\u89E3\u6790\u8BA1\u5212\u4EFB\u52A1\u540D\u79F0\uFF0C\u5DF2\u8DF3\u8FC7" };
  }
  const flag = action === "disable" ? "/DISABLE" : "/ENABLE";
  try {
    const result = await runner("schtasks.exe", ["/Change", "/TN", taskName, flag], { timeout: options.timeout ?? 2e4 });
    if (result.ok) return { ok: true, taskName, code: result.code };
    const detail = [result.stderr.trim(), result.stdout.trim()].filter(Boolean).join(" ").trim();
    return {
      ok: false,
      taskName,
      code: result.code,
      detail: detail || void 0,
      error: readableSchtasksError(result, taskName)
    };
  } catch (error) {
    return { ok: false, taskName, code: -1, error: `\u65E0\u6CD5\u6267\u884C schtasks\uFF1A${errorMessage(error)}` };
  }
}
async function disableScheduledTaskItem(item, cleanCtx, runner = defaultCommandRunner) {
  if (cleanCtx.signal?.aborted) return fail(item, "\u6E05\u7406\u5DF2\u53D6\u6D88");
  const ref = scheduledTaskRefFromItem(item);
  if (!ref) return fail(item, "\u65E0\u6CD5\u89E3\u6790\u8BA1\u5212\u4EFB\u52A1\u540D\u79F0");
  if (isProtectedScheduledTask(ref)) return fail(item, "Windows \u7CFB\u7EDF\u7EF4\u62A4\u8BA1\u5212\u4EFB\u52A1\u53D7\u4FDD\u62A4\uFF0C\u7981\u6B62\u901A\u8FC7\u542F\u52A8\u9879\u6E05\u7406\u7981\u7528");
  if (cleanCtx.dryRun) return { itemId: item.id, path: item.path, ok: true, bytes: 0 };
  const change = await changeScheduledTaskState(runner, ref, "disable");
  if (!change.ok) {
    cleanCtx.logger.warn(`\u7981\u7528\u8BA1\u5212\u4EFB\u52A1\u5931\u8D25\uFF1A${change.error ?? change.taskName}`);
    let error = change.error ?? "\u7981\u7528\u8BA1\u5212\u4EFB\u52A1\u5931\u8D25";
    if (!cleanCtx.env.elevated && !error.includes("\u7BA1\u7406\u5458\u6743\u9650")) {
      error += "\uFF08\u5F53\u524D\u4E0D\u662F\u7BA1\u7406\u5458\u6743\u9650\uFF0C\u5EFA\u8BAE\u4EE5\u7BA1\u7406\u5458\u8EAB\u4EFD\u8FD0\u884C CordClean \u540E\u91CD\u8BD5\uFF09";
    }
    return fail(item, error);
  }
  cleanCtx.logger.info(`\u5DF2\u7981\u7528\u8BA1\u5212\u4EFB\u52A1\uFF08\u53EF\u6062\u590D\uFF09\uFF1A${change.taskName}`);
  return { itemId: item.id, path: item.path, ok: true, bytes: 0 };
}
var Config = import_schemastery.default.object({
  includeHklm: import_schemastery.default.boolean().default(true).description("\u540C\u65F6\u626B\u63CF HKLM\uFF08\u6240\u6709\u7528\u6237\uFF09\u4E0B\u7684 Run / RunOnce \u542F\u52A8\u9879\uFF0C\u5220\u9664\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650"),
  includeScheduledTasks: import_schemastery.default.boolean().default(true).description("\u5217\u51FA\u975E\u7981\u7528\u7684\u8BA1\u5212\u4EFB\u52A1\uFF1B\u6E05\u7406\u52A8\u4F5C\u662F\u7981\u7528\uFF08\u4E0D\u5220\u9664\u4EFB\u52A1\uFF0C\u53EF\u7528 /ENABLE \u6062\u590D\uFF09\uFF0C\u4FEE\u6539\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650"),
  backupDir: import_schemastery.default.string().default("").description("\u6CE8\u518C\u8868\u5907\u4EFD\u76EE\u5F55\uFF0C\u7559\u7A7A\u5219\u4F7F\u7528\u5E94\u7528\u6570\u636E\u76EE\u5F55\u4E0B\u7684 backups \u6587\u4EF6\u5939")
});
function registrySources() {
  const run = "Microsoft\\Windows\\CurrentVersion\\Run";
  const runOnce = "Microsoft\\Windows\\CurrentVersion\\RunOnce";
  const wowRun = "WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run";
  const wowRunOnce = "WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\RunOnce";
  return [
    {
      alias: "HKCU-Run",
      keyPath: `HKEY_CURRENT_USER\\Software\\${run}`,
      psPath: `HKCU:\\Software\\${run}`,
      label: "\u5F53\u524D\u7528\u6237\u542F\u52A8\uFF08Run\uFF09",
      machine: false
    },
    {
      alias: "HKCU-RunOnce",
      keyPath: `HKEY_CURRENT_USER\\Software\\${runOnce}`,
      psPath: `HKCU:\\Software\\${runOnce}`,
      label: "\u5F53\u524D\u7528\u6237\u4E00\u6B21\u6027\u542F\u52A8\uFF08RunOnce\uFF09",
      machine: false
    },
    {
      alias: "HKLM-Run",
      keyPath: `HKEY_LOCAL_MACHINE\\SOFTWARE\\${run}`,
      psPath: `HKLM:\\SOFTWARE\\${run}`,
      label: "\u6240\u6709\u7528\u6237\u542F\u52A8\uFF08Run\uFF09",
      machine: true
    },
    {
      alias: "HKLM-RunOnce",
      keyPath: `HKEY_LOCAL_MACHINE\\SOFTWARE\\${runOnce}`,
      psPath: `HKLM:\\SOFTWARE\\${runOnce}`,
      label: "\u6240\u6709\u7528\u6237\u4E00\u6B21\u6027\u542F\u52A8\uFF08RunOnce\uFF09",
      machine: true
    },
    {
      alias: "HKLM-WOW-Run",
      keyPath: `HKEY_LOCAL_MACHINE\\SOFTWARE\\${wowRun}`,
      psPath: `HKLM:\\SOFTWARE\\${wowRun}`,
      label: "32 \u4F4D\u7A0B\u5E8F\u542F\u52A8\uFF08WOW6432Node\\Run\uFF09",
      machine: true
    },
    {
      alias: "HKLM-WOW-RunOnce",
      keyPath: `HKEY_LOCAL_MACHINE\\SOFTWARE\\${wowRunOnce}`,
      psPath: `HKLM:\\SOFTWARE\\${wowRunOnce}`,
      label: "32 \u4F4D\u7A0B\u5E8F\u4E00\u6B21\u6027\u542F\u52A8\uFF08WOW6432Node\\RunOnce\uFF09",
      machine: true
    }
  ];
}
function folderSources(env) {
  return [
    {
      key: "user-startup",
      label: "\u5F53\u524D\u7528\u6237\u542F\u52A8\u6587\u4EF6\u5939",
      path: path.join(env.appData, "Microsoft", "Windows", "Start Menu", "Programs", "Startup")
    },
    {
      key: "common-startup",
      label: "\u6240\u6709\u7528\u6237\u542F\u52A8\u6587\u4EF6\u5939",
      path: path.join(env.programData, "Microsoft", "Windows", "Start Menu", "Programs", "Startup")
    }
  ];
}
function startupApprovedRunKey(source) {
  if (source.alias === "HKCU-Run") return "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run";
  return void 0;
}
function startupApprovedFolderKey(folderKey) {
  if (folderKey === "user-startup") return "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\StartupFolder";
  return void 0;
}
var KEEP_HINT_PATTERN = /(defender|security|antivirus|火绒|360|管家|nvidia|amd|realtek|synaptics|intel|thinkpad|lenovo|dell|hp|输入法|ime|onedrive|dropbox|icloud|坚果云|syncthing)/i;
function startupKeepHint(text) {
  return KEEP_HINT_PATTERN.test(text) ? "\u5EFA\u8BAE\u4FDD\u7559\uFF08\u5B89\u5168\u8F6F\u4EF6 / \u786C\u4EF6\u7BA1\u7406 / \u8F93\u5165\u6CD5 / \u4E91\u540C\u6B65\uFF09\uFF1A" : "";
}
var STARTUP_APPROVED_DISABLED_HEX = "030000000000000000000000";
function buildRegistryDraft(source, entry) {
  const command = ellipsis(entry.value, COMMAND_NOTE_MAX);
  const requiresAdmin = source.machine;
  const disableKey = startupApprovedRunKey(source);
  const action = disableKey ? "disable" : "delete";
  const keepHint = startupKeepHint(`${entry.name} ${entry.value}`);
  return {
    path: `${source.keyPath}\\${entry.name}`,
    kind: "registry",
    size: 0,
    title: entry.name,
    risk: "caution",
    defaultSelected: false,
    note: disableKey ? `${keepHint}\u6E05\u7406\u52A8\u4F5C\u662F\u7981\u7528\uFF08StartupApproved\uFF0C\u53EF\u6062\u590D\uFF1B\u4E5F\u53EF\u5728\u4EFB\u52A1\u7BA1\u7406\u5668\u2192\u542F\u52A8\u5E94\u7528\u542F\u7528\uFF09${requiresAdmin ? " \xB7 \u6240\u6709\u7528\u6237\u542F\u52A8\u9879\uFF0C\u4FEE\u6539\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650" : ""} \xB7 ${command}` : `${keepHint}${requiresAdmin ? "\u6240\u6709\u7528\u6237\u542F\u52A8\u9879\uFF0C\u5220\u9664\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650" : "\u5220\u9664\u542F\u52A8\u9879"} \xB7 ${command}`,
    meta: {
      command: entry.value,
      hive: source.keyPath.split("\\")[0],
      keyPath: source.keyPath,
      valueName: entry.name,
      label: source.label,
      kind: "registry",
      action,
      ...disableKey ? { disableKey, restorable: true } : {},
      requiresAdmin
    }
  };
}
function buildStartupFolderDraft(folder, entry, policyAllowed) {
  const requiresAdmin = folder.key === "common-startup";
  const adminNote = requiresAdmin ? "\u5220\u9664\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650" : "\u53EF\u76F4\u63A5\u5904\u7406";
  const protectionNote = policyAllowed ? "" : "\uFF08\u53D7\u5185\u6838\u8DEF\u5F84\u4FDD\u62A4\uFF0C\u9700\u5728\u7CFB\u7EDF\u8BBE\u7F6E\u4E2D\u7981\u7528\uFF09";
  const disableKey = startupApprovedFolderKey(folder.key);
  const keepHint = startupKeepHint(entry.name);
  return {
    path: entry.path,
    kind: "file",
    size: entry.size,
    title: entry.name,
    risk: "caution",
    defaultSelected: false,
    note: disableKey ? `${keepHint}${folder.label}\u4E2D\u7684\u81EA\u542F\u52A8\u6587\u4EF6\uFF1A\u6E05\u7406\u52A8\u4F5C\u662F\u7981\u7528\uFF08StartupApproved\uFF0C\u53EF\u6062\u590D\uFF09${protectionNote} \xB7 \u4E5F\u53EF\u5728\u4EFB\u52A1\u7BA1\u7406\u5668\u2192\u542F\u52A8\u5E94\u7528\u542F\u7528` : `${keepHint}${folder.label}\u4E2D\u7684\u81EA\u542F\u52A8\u6587\u4EF6\uFF08${adminNote}\uFF09${protectionNote}`,
    meta: {
      source: folder.key,
      label: folder.label,
      folder: folder.path,
      kind: "startup-folder",
      action: disableKey ? "disable" : "delete",
      ...disableKey ? { disableKey, restorable: true } : {},
      requiresAdmin
    }
  };
}
function buildScheduledTaskDraft(ref, state) {
  const taskFullName = scheduledTaskFullName(ref);
  const stateText = state ? `\u5F53\u524D\u72B6\u6001\uFF1A${state}` : "\u72B6\u6001\u672A\u77E5";
  return {
    path: `task:${taskFullName}`,
    kind: "entry",
    size: 0,
    title: ref.taskName,
    risk: "risky",
    defaultSelected: false,
    note: `\u8BA1\u5212\u4EFB\u52A1\uFF08${stateText}\uFF09\uFF1A\u6E05\u7406\u52A8\u4F5C\u662F\u7981\u7528\uFF08\u53EF\u6062\u590D\uFF0C\u4E0D\u5220\u9664\u4EFB\u52A1\uFF09\uFF0C\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF1B\u6062\u590D\u7528 schtasks /Change /ENABLE`,
    meta: {
      taskName: ref.taskName,
      taskPath: normalizeTaskPath(ref.taskPath),
      taskFullName,
      state,
      kind: "scheduled-task",
      action: "disable",
      restorable: true,
      requiresAdmin: true
    }
  };
}
function parseRegistryText(output) {
  return parseRegValues(output).map((entry) => ({ name: entry.name, value: entry.value }));
}
function hasGarbledText(values) {
  return values.some((value) => value.name.includes("\uFFFD") || value.value.includes("\uFFFD"));
}
function stringifyRegistryValue(value) {
  if (Array.isArray(value)) return value.map((item) => String(item)).join(" ");
  if (value === null || value === void 0) return "";
  return String(value);
}
async function readRegistryValuesViaPowerShell(psPath) {
  const script = [
    `$key = '${psPath}'`,
    "if (Test-Path -LiteralPath $key) {",
    "  Get-ItemProperty -LiteralPath $key | Select-Object * -ExcludeProperty 'PS*' | ConvertTo-Json -Compress",
    "}"
  ].join("; ");
  const result = await powershell(script, { timeout: 2e4 });
  if (!result.ok || !result.stdout.trim()) return [];
  try {
    const data = JSON.parse(result.stdout);
    if (!data || typeof data !== "object" || Array.isArray(data)) return [];
    return Object.entries(data).filter(([, value]) => value !== null && value !== void 0).map(([name2, value]) => ({ name: name2, value: stringifyRegistryValue(value) }));
  } catch {
    return [];
  }
}
async function collectRegistryValues(scan, sources) {
  const primaries = await mapLimit(sources, REG_CONCURRENCY, async (source) => {
    const result = await reg(["query", source.keyPath]);
    if (!result.ok) {
      const detail = result.stderr.trim() || `reg.exe \u67E5\u8BE2\u5931\u8D25\uFF08\u9000\u51FA\u7801 ${result.code}\uFF09`;
      const missing = /unable to find|cannot find|specified registry key|系统找不到指定的注册表项|找不到指定的注册表项/i.test(detail);
      if (missing) scan.reportRoot(source.keyPath, "unsupported", "\u6CE8\u518C\u8868\u952E\u4E0D\u5B58\u5728\uFF08\u672C\u673A\u672A\u914D\u7F6E\u6B64\u6765\u6E90\uFF09");
      else {
        scan.reportRoot(source.keyPath, "inaccessible", detail);
        scan.markIncomplete(`\u6CE8\u518C\u8868\u6765\u6E90\u65E0\u6CD5\u8BFB\u53D6\uFF1A${detail}`, source.keyPath);
        scan.addError({ path: source.keyPath, message: detail });
      }
      return { source, values: [], failed: !missing };
    }
    scan.reportRoot(source.keyPath, "scanned");
    return { source, values: parseRegistryText(result.stdout), failed: false };
  });
  const needFallback = primaries.filter((item) => !item.failed && (!item.values.length || hasGarbledText(item.values)));
  if (!needFallback.length) return primaries;
  const fallback = await mapLimit(needFallback, REG_CONCURRENCY, async (item) => {
    const values = await readRegistryValuesViaPowerShell(item.source.psPath);
    return { keyPath: item.source.keyPath, values: values.length ? values : item.values };
  });
  const byKey = new Map(fallback.map((item) => [item.keyPath, item.values]));
  scan.logger.debug(`\u6CE8\u518C\u8868\u8BFB\u53D6\u515C\u5E95\uFF1A${needFallback.map((item) => item.source.alias).join(", ")}`);
  return primaries.map((item) => {
    const values = byKey.get(item.source.keyPath) ?? item.values;
    if (hasGarbledText(values)) {
      scan.markIncomplete("\u6CE8\u518C\u8868\u503C\u7ECF\u8FC7 PowerShell \u515C\u5E95\u540E\u4ECD\u5B58\u5728\u7F16\u7801\u66FF\u6362\u5B57\u7B26", item.source.keyPath);
    }
    return { source: item.source, values };
  });
}
async function scanRegistry(scan, includeHklm) {
  const allSources = registrySources();
  const sources = allSources.filter((source) => includeHklm || !source.machine);
  if (!includeHklm) {
    for (const source of allSources.filter((item) => item.machine)) {
      scan.reportRoot(source.keyPath, "excluded", "\u914D\u7F6E\u4E3A\u4EC5\u626B\u63CF\u5F53\u524D\u7528\u6237\u6CE8\u518C\u8868\uFF08HKCU\uFF09");
    }
  }
  const groups = await collectRegistryValues(scan, sources);
  for (const { source, values } of groups) {
    scan.throwIfAborted();
    for (const entry of values) {
      if (!entry.name || entry.name === "(Default)" || entry.name === "(\u9ED8\u8BA4)") continue;
      scan.emit(buildRegistryDraft(source, entry));
    }
  }
}
async function scanStartupFolders(scan, env) {
  for (const folder of folderSources(env)) {
    scan.throwIfAborted();
    let rootStat;
    try {
      rootStat = await fs3.lstat(folder.path);
    } catch (error) {
      const code = error.code;
      if (code === "ENOENT" || code === "ENOTDIR") {
        scan.reportRoot(folder.path, "unsupported", "\u542F\u52A8\u6587\u4EF6\u5939\u4E0D\u5B58\u5728");
      } else {
        scan.reportRoot(folder.path, "inaccessible", errorMessage(error));
        scan.markIncomplete(`\u542F\u52A8\u6587\u4EF6\u5939\u65E0\u6CD5\u8BBF\u95EE\uFF1A${errorMessage(error)}`, folder.path);
        scan.addError({ path: folder.path, message: errorMessage(error), code });
      }
      continue;
    }
    if (rootStat.isSymbolicLink()) {
      scan.reportRoot(folder.path, "excluded", "\u542F\u52A8\u6587\u4EF6\u5939\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
      scan.markExcluded(folder.path, "\u542F\u52A8\u6587\u4EF6\u5939\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF");
      continue;
    }
    if (!rootStat.isDirectory()) {
      scan.reportRoot(folder.path, "unsupported", "\u542F\u52A8\u6587\u4EF6\u5939\u76EE\u6807\u4E0D\u662F\u76EE\u5F55");
      continue;
    }
    let incompleteReason;
    let completed = false;
    scan.reportRoot(folder.path, "incomplete", "\u542F\u52A8\u6587\u4EF6\u5939\u626B\u63CF\u8FDB\u884C\u4E2D", "progress");
    try {
      for await (const entry of walk(folder.path, {
        maxDepth: 1,
        signal: scan.signal,
        onError: (target, error) => {
          incompleteReason = `\u542F\u52A8\u6587\u4EF6\u5939\u8BFB\u53D6\u5931\u8D25\uFF1A${errorMessage(error)}`;
          scan.markIncomplete(incompleteReason, target);
          scan.addError({ path: target, message: errorMessage(error) });
        },
        onSkip: (target, reason) => {
          if (reason === "link") scan.markExcluded(target, "\u7B26\u53F7\u94FE\u63A5/\u8054\u63A5\u70B9\u4E0D\u8DDF\u968F\u626B\u63CF");
          else {
            incompleteReason = reason === "max-depth" ? "\u542F\u52A8\u6587\u4EF6\u5939\u626B\u63CF\u8FBE\u5230\u6DF1\u5EA6\u4E0A\u9650" : "\u542F\u52A8\u6587\u4EF6\u5939\u626B\u63CF\u8FBE\u5230\u6761\u76EE\u4E0A\u9650";
            scan.markIncomplete(incompleteReason, target);
          }
        }
      })) {
        if (entry.isDirectory) continue;
        if (entry.name.toLowerCase() === "desktop.ini") {
          scan.markExcluded(entry.path, "\u8D44\u6E90\u7BA1\u7406\u5668 desktop.ini \u914D\u7F6E\u6587\u4EF6");
          continue;
        }
        const allowed = scan.pathPolicy.check(entry.path).allowed;
        scan.emit(buildStartupFolderDraft(folder, entry, allowed));
      }
      completed = !scan.signal.aborted;
      if (!completed) incompleteReason = "\u542F\u52A8\u6587\u4EF6\u5939\u626B\u63CF\u5DF2\u53D6\u6D88";
    } finally {
      scan.reportRoot(folder.path, completed && !incompleteReason ? "scanned" : "incomplete", incompleteReason);
    }
  }
}
function scheduledStateName(state) {
  if (typeof state === "string" && state) return TASK_STATE_NAMES[state] ?? state;
  if (typeof state === "number") return TASK_STATE_NAMES[String(state)] ?? String(state);
  return "\u672A\u77E5";
}
async function scanScheduledTasks(scan) {
  const scheduledRoot = "task:scheduled";
  scan.reportRoot(scheduledRoot, "incomplete", "\u8BA1\u5212\u4EFB\u52A1\u679A\u4E3E\u8FDB\u884C\u4E2D", "progress");
  const result = await powershell(
    'Get-ScheduledTask | Where-Object {$_.State -ne "Disabled"} | Select-Object TaskName,TaskPath,State | ConvertTo-Json -Compress',
    { timeout: 6e4 }
  );
  if (!result.ok) {
    const message = `\u8BFB\u53D6\u8BA1\u5212\u4EFB\u52A1\u5931\u8D25\uFF1A${result.stderr.trim() || "\u672A\u77E5\u9519\u8BEF"}`;
    scan.reportRoot(scheduledRoot, "inaccessible", message);
    scan.markIncomplete(message, scheduledRoot);
    scan.addError({ path: scheduledRoot, message });
    return;
  }
  if (!result.stdout.trim()) {
    scan.reportRoot(scheduledRoot, "scanned");
    return;
  }
  let parsed2;
  try {
    parsed2 = JSON.parse(result.stdout);
  } catch (error) {
    const message = `\u89E3\u6790\u8BA1\u5212\u4EFB\u52A1\u5217\u8868\u5931\u8D25\uFF1A${errorMessage(error)}`;
    scan.reportRoot(scheduledRoot, "incomplete", message);
    scan.markIncomplete(message, scheduledRoot);
    scan.addError({ path: scheduledRoot, message });
    return;
  }
  const list = parsed2 === null ? [] : Array.isArray(parsed2) ? parsed2 : [parsed2];
  let emitted = 0;
  let protectedSkipped = 0;
  let truncated = false;
  let malformedRecords = 0;
  for (const raw of list) {
    scan.throwIfAborted();
    const record = raw && typeof raw === "object" ? raw : void 0;
    const name2 = typeof record?.TaskName === "string" ? record.TaskName.trim() : "";
    if (!name2) {
      malformedRecords++;
      continue;
    }
    const rawPath = typeof record?.TaskPath === "string" ? record.TaskPath : "\\";
    const taskPath = rawPath.endsWith("\\") ? rawPath : `${rawPath}\\`;
    if (isProtectedScheduledTask({ taskName: name2, taskPath })) {
      protectedSkipped++;
      continue;
    }
    if (emitted >= MAX_SCHEDULED_TASKS) {
      truncated = true;
      scan.addError({ path: scheduledRoot, message: `\u8BA1\u5212\u4EFB\u52A1\u8D85\u8FC7\u4E0A\u9650\uFF08${MAX_SCHEDULED_TASKS}\uFF09\uFF0C\u5DF2\u622A\u65AD` });
      scan.markIncomplete(`\u8BA1\u5212\u4EFB\u52A1\u8D85\u8FC7\u4E0A\u9650\uFF08${MAX_SCHEDULED_TASKS}\uFF09\uFF0C\u7ED3\u679C\u5DF2\u622A\u65AD`, scheduledRoot);
      break;
    }
    emitted++;
    scan.emit(buildScheduledTaskDraft({ taskName: name2, taskPath }, scheduledStateName(record?.State)));
  }
  if (malformedRecords) {
    const reason = `${malformedRecords} \u6761\u8BA1\u5212\u4EFB\u52A1\u8BB0\u5F55\u7F3A\u5C11\u6709\u6548 TaskName\uFF0C\u65E0\u6CD5\u7EB3\u5165\u7ED3\u679C`;
    scan.markIncomplete(reason, scheduledRoot);
    scan.addError({ path: scheduledRoot, message: reason });
  }
  scan.reportRoot(scheduledRoot, truncated || malformedRecords ? "incomplete" : "scanned", truncated ? "\u8BA1\u5212\u4EFB\u52A1\u8FBE\u5230\u679A\u4E3E\u4E0A\u9650" : malformedRecords ? "\u8BA1\u5212\u4EFB\u52A1\u8BB0\u5F55\u683C\u5F0F\u5F02\u5E38" : void 0);
  if (protectedSkipped) {
    scan.markExcludedCount(protectedSkipped);
    scan.logger.info(`\u5DF2\u8DF3\u8FC7 ${protectedSkipped} \u4E2A Windows \u7CFB\u7EDF\u7EF4\u62A4\u8BA1\u5212\u4EFB\u52A1\uFF08\u66F4\u65B0/\u5B89\u5168/\u7EF4\u62A4\u7B49\uFF09\uFF0C\u907F\u514D\u8BEF\u7981\u7528\u7CFB\u7EDF\u7EC4\u4EF6`);
  }
}
function formatStamp(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return [
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`,
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  ].join("-");
}
function keyAlias(keyPath) {
  const parts = keyPath.split("\\").filter(Boolean);
  const hive = (parts[0] ?? "HKEY").replace(/^HKEY_CURRENT_USER$/i, "HKCU").replace(/^HKEY_LOCAL_MACHINE$/i, "HKLM").replace(/^HKEY_USERS$/i, "HKU").replace(/^HKEY_CLASSES_ROOT$/i, "HKCR");
  const tail = parts[parts.length - 1] ?? "key";
  const wow = parts.some((part) => part.toLowerCase() === "wow6432node") ? "-WOW" : "";
  return `${hive}-${tail}${wow}`.replace(/[^A-Za-z0-9_-]+/g, "");
}
function resolveBackupDir(env, configured) {
  const trimmed = (configured ?? "").trim();
  return trimmed ? path.resolve(trimmed) : path.join(env.dataDir, "backups");
}
function resolveItemKind(item, meta) {
  const tag = typeof meta.kind === "string" ? meta.kind : "";
  if (tag === "registry" || tag === "startup-folder" || tag === "scheduled-task") return tag;
  if (item.kind === "registry") return "registry";
  if (item.kind === "entry" || item.path.startsWith("task:")) return "scheduled-task";
  if (item.kind === "file" || item.kind === "directory") return "startup-folder";
  return "unknown";
}
function splitRegistryPath(item, meta) {
  if (typeof meta.keyPath === "string" && typeof meta.valueName === "string" && meta.valueName) {
    return { keyPath: meta.keyPath, valueName: meta.valueName };
  }
  const index = item.path.lastIndexOf("\\");
  if (index <= 0) return { keyPath: "", valueName: "" };
  return { keyPath: item.path.slice(0, index), valueName: item.path.slice(index + 1) };
}
function fail(item, error) {
  return { itemId: item.id, path: item.path, ok: false, bytes: 0, error };
}
function itemRequiresAdmin(meta) {
  if (meta.requiresAdmin === true) return true;
  if (meta.source === "common-startup") return true;
  return typeof meta.keyPath === "string" && /^HKEY_LOCAL_MACHINE/i.test(meta.keyPath);
}
function commandDetail(parts) {
  return parts.map((part) => (part ?? "").trim()).filter(Boolean).join(" ").replace(/\s+/g, " ");
}
function readableActionError(item, actionText, detail, requiresAdmin, env) {
  const text = (detail ?? "").trim();
  const suffix = text ? `\uFF08${ellipsis(text, 160)}\uFF09` : "";
  if (ACCESS_DENIED_PATTERN.test(text) || requiresAdmin && !env.elevated) {
    return `\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF1A${actionText}\u300C${item.title}\u300D\u5931\u8D25${suffix}\u3002\u8BF7\u4EE5\u7BA1\u7406\u5458\u8EAB\u4EFD\u91CD\u65B0\u8FD0\u884C CordClean \u540E\u91CD\u8BD5`;
  }
  if (TARGET_NOT_FOUND_PATTERN.test(text)) {
    return `${actionText}\u300C${item.title}\u300D\u5931\u8D25\uFF1A\u76EE\u6807\u5DF2\u4E0D\u5B58\u5728\u6216\u88AB\u5176\u5B83\u7A0B\u5E8F\u4FEE\u6539`;
  }
  return `${actionText}\u300C${item.title}\u300D\u5931\u8D25${suffix || "\uFF1A\u672A\u77E5\u9519\u8BEF"}`;
}
async function backupRegistryKey(keyPath, backupDir, stamp, cleanCtx) {
  try {
    await ensureBackupDir(backupDir);
  } catch (error) {
    cleanCtx.logger.warn(`\u521B\u5EFA\u5907\u4EFD\u76EE\u5F55\u5931\u8D25\uFF1A${errorMessage(error)}`);
    return null;
  }
  const file = path.join(backupDir, `startup-${stamp}-${keyAlias(keyPath)}.reg`);
  if (!await regExport(keyPath, file)) {
    cleanCtx.logger.warn(`\u5BFC\u51FA\u6CE8\u518C\u8868\u5907\u4EFD\u5931\u8D25\uFF1A${keyPath}`);
    return null;
  }
  cleanCtx.logger.info(`\u5DF2\u5BFC\u51FA\u6CE8\u518C\u8868\u5907\u4EFD\uFF1A${file}`);
  return file;
}
function createStartupPlugin(options = {}) {
  const runner = options.runner ?? defaultCommandRunner;
  return defineCleanerPlugin({
    name: "startup",
    version: "1.2.0",
    description: "\u6CE8\u518C\u8868 Run/RunOnce \u4E0E\u542F\u52A8\u6587\u4EF6\u5939\u4E2D\u7684\u81EA\u542F\u52A8\u9879\uFF08\u5907\u4EFD\u540E\u5220\u9664\uFF09\uFF1B\u8BA1\u5212\u4EFB\u52A1\u4EC5\u66B4\u9732\u7B2C\u4E09\u65B9/\u7528\u6237\u4EFB\u52A1\u4F9B\u7981\u7528\uFF08\u53EF\u6062\u590D\uFF09\uFF1BWindows \u7CFB\u7EDF\u7EF4\u62A4\u4EFB\u52A1\u81EA\u52A8\u4FDD\u62A4",
    inject: ["cleaner", "pathPolicy", "system"],
    Config,
    setup(ctx, config) {
      const env = ctx.system.env;
      const settings = {
        includeHklm: config?.includeHklm ?? true,
        includeScheduledTasks: config?.includeScheduledTasks ?? true,
        backupDir: config?.backupDir ?? ""
      };
      const registryTargets = registrySources().map((source) => source.keyPath);
      const folderTargets = folderSources(env).map((folder) => folder.path);
      ctx.effect(
        () => ctx.cleaner.define({
          id: "startup",
          name: "\u542F\u52A8\u9879",
          description: "\u6CE8\u518C\u8868 Run/RunOnce \u4E0E\u542F\u52A8\u6587\u4EF6\u5939\u4E2D\u7684\u81EA\u542F\u52A8\u9879\uFF1B\u8BA1\u5212\u4EFB\u52A1\u7684\u6E05\u7406\u52A8\u4F5C\u662F\u7981\u7528\uFF08\u53EF\u6062\u590D\uFF09\uFF1BWindows \u7CFB\u7EDF\u7EF4\u62A4\u4EFB\u52A1\u81EA\u52A8\u8DF3\u8FC7",
          category: "startup",
          risk: "caution",
          icon: "rocket",
          defaultSelected: false,
          requiresAdmin: true,
          estimatedMs: 8e3,
          targets: [...registryTargets, ...folderTargets, ...settings.includeScheduledTasks ? ["task:scheduled"] : []],
          tips: [
            "\u6CE8\u518C\u8868\u542F\u52A8\u9879\u5220\u9664\u524D\u4F1A\u81EA\u52A8\u5BFC\u51FA .reg \u5907\u4EFD\u5230\u6570\u636E\u76EE\u5F55 backups \u6587\u4EF6\u5939\uFF0C\u8BEF\u5220\u53EF\u4ECE\u5907\u4EFD\u6062\u590D",
            "\u8BA1\u5212\u4EFB\u52A1\u7684\u6E05\u7406\u52A8\u4F5C\u662F\u300C\u7981\u7528\u300D\u800C\u4E0D\u662F\u5220\u9664\uFF1A\u4EFB\u52A1\u672C\u4F53\u4FDD\u7559\uFF0C\u53EF\u7528 schtasks /Change /ENABLE \u6062\u590D",
            "HKLM \u542F\u52A8\u9879\u3001\u8BA1\u5212\u4EFB\u52A1\u4E0E\u6240\u6709\u7528\u6237\u542F\u52A8\u6587\u4EF6\u5939\u9700\u8981\u4EE5\u7BA1\u7406\u5458\u8EAB\u4EFD\u8FD0\u884C\u624D\u80FD\u4FEE\u6539"
          ],
          async scan(scan) {
            const scheduled = settings.includeScheduledTasks ? scanScheduledTasks(scan) : void 0;
            if (!settings.includeScheduledTasks) scan.reportRoot("task:scheduled", "excluded", "\u914D\u7F6E\u5DF2\u5173\u95ED\u8BA1\u5212\u4EFB\u52A1\u626B\u63CF");
            await scanRegistry(scan, settings.includeHklm);
            await scanStartupFolders(scan, env);
            if (scheduled) await scheduled;
          },
          async clean(items, cleanCtx) {
            const results = [];
            const backupDir = resolveBackupDir(cleanCtx.env, settings.backupDir);
            const stamp = formatStamp(/* @__PURE__ */ new Date());
            const backups = /* @__PURE__ */ new Map();
            for (const item of items) {
              if (cleanCtx.signal.aborted) break;
              const meta = item.meta ?? {};
              const kind2 = resolveItemKind(item, meta);
              const requiresAdmin = itemRequiresAdmin(meta);
              if (cleanCtx.dryRun) {
                results.push({ itemId: item.id, path: item.path, ok: true, bytes: item.size });
                continue;
              }
              if (kind2 === "scheduled-task") {
                results.push(await disableScheduledTaskItem(item, cleanCtx, runner));
                continue;
              }
              if (kind2 === "registry") {
                const { keyPath, valueName } = splitRegistryPath(item, meta);
                if (!keyPath || !valueName) {
                  results.push(fail(item, "\u65E0\u6CD5\u89E3\u6790\u6CE8\u518C\u8868\u952E\u8DEF\u5F84"));
                  continue;
                }
                const cacheKey = keyPath.toLowerCase();
                let backupFile = backups.get(cacheKey);
                if (backupFile === void 0) {
                  backupFile = await backupRegistryKey(keyPath, backupDir, stamp, cleanCtx);
                  backups.set(cacheKey, backupFile);
                }
                if (!backupFile) {
                  results.push(
                    fail(
                      item,
                      requiresAdmin ? `\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF1A\u5BFC\u51FA HKLM \u542F\u52A8\u9879\u300C${item.title}\u300D\u5907\u4EFD\u5931\u8D25\uFF0C\u5DF2\u8DF3\u8FC7\u8BE5\u9879\u3002\u8BF7\u4EE5\u7BA1\u7406\u5458\u8EAB\u4EFD\u91CD\u65B0\u8FD0\u884C CordClean \u540E\u91CD\u8BD5` : "\u5BFC\u51FA\u6CE8\u518C\u8868\u5907\u4EFD\u5931\u8D25\uFF0C\u5DF2\u8DF3\u8FC7\u8BE5\u9879"
                    )
                  );
                  continue;
                }
                const action = typeof meta.action === "string" ? meta.action : "delete";
                const disableKey = typeof meta.disableKey === "string" ? meta.disableKey : "";
                const applied = action === "disable" && disableKey ? await reg(["add", disableKey, "/v", valueName, "/t", "REG_BINARY", "/d", STARTUP_APPROVED_DISABLED_HEX, "/f"]) : await reg(["delete", keyPath, "/v", valueName, "/f"]);
                if (applied.ok) {
                  results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 });
                } else {
                  const detail = commandDetail([applied.stderr, applied.stdout]);
                  results.push(
                    fail(
                      item,
                      readableActionError(
                        item,
                        action === "disable" ? "\u7981\u7528\u542F\u52A8\u9879" : requiresAdmin ? "\u5220\u9664 HKLM \u542F\u52A8\u9879" : "\u5220\u9664\u542F\u52A8\u9879",
                        detail,
                        requiresAdmin,
                        cleanCtx.env
                      )
                    )
                  );
                }
                continue;
              }
              if (kind2 === "startup-folder") {
                const action = typeof meta.action === "string" ? meta.action : "delete";
                const disableKey = typeof meta.disableKey === "string" ? meta.disableKey : "";
                if (action === "disable" && disableKey) {
                  const valueName = path.basename(item.path);
                  const applied = await reg(["add", disableKey, "/v", valueName, "/t", "REG_BINARY", "/d", STARTUP_APPROVED_DISABLED_HEX, "/f"]);
                  if (applied.ok) {
                    results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 });
                  } else {
                    results.push(
                      fail(
                        item,
                        readableActionError(
                          item,
                          "\u7981\u7528\u542F\u52A8\u6587\u4EF6\u5939\u4E2D\u7684\u81EA\u542F\u52A8\u6587\u4EF6",
                          commandDetail([applied.stderr, applied.stdout]),
                          requiresAdmin,
                          cleanCtx.env
                        )
                      )
                    );
                  }
                  continue;
                }
                if (!cleanCtx.deleteInternal) {
                  results.push(fail(item, "\u5185\u6838\u672A\u63D0\u4F9B\u7EDF\u4E00\u5220\u9664\u5165\u53E3\uFF0C\u5DF2\u8DF3\u8FC7\uFF08\u9700\u5347\u7EA7\u5185\u6838\uFF09"));
                  continue;
                }
                const removed = await cleanCtx.deleteInternal(item.path, "startup-entry");
                if (removed.ok) {
                  results.push({ itemId: item.id, path: item.path, ok: true, bytes: removed.bytes || item.size });
                } else {
                  results.push(
                    fail(
                      item,
                      readableActionError(
                        item,
                        "\u5220\u9664\u542F\u52A8\u6587\u4EF6\u5939\u4E2D\u7684\u81EA\u542F\u52A8\u6587\u4EF6",
                        removed.error,
                        requiresAdmin,
                        cleanCtx.env
                      )
                    )
                  );
                }
                continue;
              }
              results.push(fail(item, "\u672A\u77E5\u7684\u542F\u52A8\u9879\u7C7B\u578B"));
            }
            return results;
          }
        })
      );
    }
  });
}
var index_default = createStartupPlugin();

// packages/plugins/startup/src/worker-entry.ts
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
