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
      return source.replace(/[_-][a-z]/g, (str2) => str2.slice(1).toUpperCase());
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
      const str2 = data.toString();
      if (str2.includes("e")) return data * Math.pow(10, digits);
      const index = str2.indexOf(".");
      if (index === -1) return data * Math.pow(10, digits);
      const frac = str2.slice(index + 1);
      const integer = str2.slice(0, index);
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

// packages/plugins/leftovers/src/index.ts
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

// packages/utils/src/proc.ts
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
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
  await fs.mkdir(dir, { recursive: true });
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

// packages/plugins/leftovers/src/residual-rules.ts
import { win32 as win322 } from "node:path";
var SUSPECT_MAX_AGE_DAYS = 180;
var SUSPECT_MIN_NAME_LENGTH = 3;
function defaultSuspectRoots(env) {
  const roots = [
    { label: "Program Files", path: env.programFiles ?? "", kind: "program-files" },
    { label: "Program Files (x86)", path: env.programFilesX86 ?? "", kind: "program-files" },
    { label: "%LOCALAPPDATA%", path: env.localAppData ?? "", kind: "local-appdata" },
    { label: "%APPDATA%", path: env.appData ?? "", kind: "roaming-appdata" },
    {
      label: "%LOCALAPPDATA%\\Programs",
      path: env.localAppData ? win322.join(env.localAppData, "Programs") : "",
      kind: "local-programs"
    },
    { label: "%PROGRAMDATA%", path: env.programData ?? "", kind: "program-data" }
  ];
  const seen = /* @__PURE__ */ new Set();
  return roots.filter((root) => {
    if (!root.path) return false;
    const key = normalizePath(root.path).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function normalizeSoftwareName(value) {
  return (value ?? "").replace(/[\u2122\u00ae\u00a9]/g, "").normalize("NFKC").toLowerCase().replace(/[\s\u3000]+/g, " ").trim().replace(/[.。,，:：;；]+$/u, "").trim();
}
var COMPANY_SUFFIX_TOKENS = /* @__PURE__ */ new Set([
  "inc",
  "incorporated",
  "corp",
  "corporation",
  "ltd",
  "limited",
  "llc",
  "co",
  "company",
  "gmbh",
  "ag",
  "plc",
  "pty",
  "pte",
  "bv",
  "nv",
  "sa",
  "sas",
  "srl",
  "oy",
  "ab",
  "kk",
  "kg",
  "spa"
]);
function normalizePublisher(value) {
  const tokens = normalizeSoftwareName(value).split(" ").filter(Boolean);
  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1].replace(/[.,]/g, "");
    if (!COMPANY_SUFFIX_TOKENS.has(last)) break;
    tokens.pop();
  }
  return tokens.join(" ");
}
function uniqueSorted(values) {
  return [...new Set([...values].filter(Boolean))].sort();
}
function installDirName(location) {
  const normalized = normalizePath(location ?? "");
  if (!normalized) return "";
  const index = normalized.lastIndexOf("\\");
  if (index < 0) return "";
  const name2 = normalized.slice(index + 1).trim();
  return /^[a-z]:$/i.test(name2) ? "" : name2;
}
function buildInstalledSoftwareIndex(entries) {
  const displayNames = [];
  const publishers = [];
  const installDirs = [];
  for (const entry of entries) {
    const displayName = normalizeSoftwareName(entry.displayName ?? "");
    if (displayName.length >= 2) displayNames.push(displayName);
    const publisher = normalizePublisher(entry.publisher ?? "");
    if (publisher.length >= 2) publishers.push(publisher);
    const installDir = normalizeSoftwareName(installDirName(entry.installLocation ?? ""));
    if (installDir.length >= 2) installDirs.push(installDir);
  }
  return {
    displayNames: uniqueSorted(displayNames),
    publishers: uniqueSorted(publishers),
    installDirs: uniqueSorted(installDirs)
  };
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function textContainsToken(haystack, token) {
  if (!haystack || !token) return false;
  const pattern = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(token)}(?:$|[^\\p{L}\\p{N}])`, "u");
  return pattern.test(haystack);
}
function nameMatches(dirName, installedName) {
  if (!dirName || !installedName) return false;
  if (dirName === installedName) return true;
  const shorter = dirName.length <= installedName.length ? dirName : installedName;
  if (shorter.length < SUSPECT_MIN_NAME_LENGTH) return false;
  return textContainsToken(dirName, installedName) || textContainsToken(installedName, dirName);
}
function findInstalledSoftwareMatch(dirName, index) {
  const dirNorm = normalizeSoftwareName(dirName);
  if (!dirNorm) return void 0;
  const dirCore = normalizePublisher(dirName);
  for (const value of index.displayNames) {
    if (nameMatches(dirNorm, value)) return { basis: "display-name", value };
  }
  for (const value of index.installDirs) {
    if (nameMatches(dirNorm, value)) return { basis: "install-dir", value };
  }
  for (const value of index.publishers) {
    if (dirNorm === value || dirCore && dirCore === value) return { basis: "publisher", value };
    if (nameMatches(dirCore || dirNorm, value)) return { basis: "publisher", value };
  }
  return void 0;
}
function ageDaysFromMtime(mtimeMs, now = Date.now()) {
  if (!Number.isFinite(mtimeMs) || !Number.isFinite(now)) return void 0;
  const diff = now - mtimeMs;
  if (diff < 0) return void 0;
  return Math.floor(diff / 864e5);
}
function isSuspectAge(ageDays, minAgeDays = SUSPECT_MAX_AGE_DAYS) {
  return typeof ageDays === "number" && Number.isFinite(ageDays) && ageDays >= minAgeDays;
}
function formatAgeDays(ageDays) {
  if (!Number.isFinite(ageDays) || ageDays < 0) return "\u672A\u77E5";
  if (ageDays < 30) return `${ageDays} \u5929`;
  if (ageDays < 365) return `${Math.floor(ageDays / 30)} \u4E2A\u6708\uFF08${ageDays} \u5929\uFF09`;
  const years = Math.round(ageDays / 365 * 10) / 10;
  return `${years.toFixed(1)} \u5E74\uFF08${ageDays} \u5929\uFF09`;
}
var WINDOWS_NAME_PATTERN = /^(windows|winsxs|system32|syswow64|wow64|regid\.)/;
var MICROSOFT_NAME_PATTERN = /^microsoft($|[\s.])/;
var TEMPORARY_DIRECTORY_NAMES = /* @__PURE__ */ new Set(["temp", "tmp", "temporary internet files", "crashdumps", "dumps"]);
var RECYCLE_BIN_DIRECTORY_NAMES = /* @__PURE__ */ new Set(["$recycle.bin", "recycler", "recycle.bin"]);
var PACKAGE_MANAGER_DIRECTORY_NAMES = /* @__PURE__ */ new Set([
  "node_modules",
  ".pnpm",
  ".pnpm-store",
  "pnpm",
  "pnpm-store",
  "npm",
  "npm-cache",
  "_cacache",
  ".npm",
  "yarn",
  "yarn-cache",
  ".yarn",
  "pip",
  "pip-cache",
  ".gradle",
  ".m2",
  ".nuget",
  ".cargo",
  ".rustup",
  ".composer",
  ".deno",
  ".bun",
  "package cache",
  "package_cache",
  "chocolatey",
  "chocolateyhttpcache",
  "scoop",
  "winget"
]);
var DEVELOPMENT_DIRECTORY_NAMES = /* @__PURE__ */ new Set([".git", ".svn", ".hg", "dist", "build", "coverage", "out", ".vs", ".vscode", ".idea"]);
var CACHE_DIRECTORY_NAMES = /* @__PURE__ */ new Set([".cache", "cache", "caches", "code cache", "gpucache", "shadercache", "webcache", "inetcache", "inetcookies", "iconcache"]);
var SYSTEM_DIRECTORY_NAMES = /* @__PURE__ */ new Set([
  "common",
  "common files",
  "internet explorer",
  "modifiablewindowsapps",
  "msbuild",
  "reference assemblies",
  "uninstall information",
  "windowsapps",
  "windows defender",
  "windows mail",
  "windows media player",
  "windows nt",
  "windows photo viewer",
  "windows portable devices",
  "windows sidebar",
  "windows security",
  "windowspowershell",
  "microsoft",
  "microsoft.net",
  "microsoft office",
  "microsoft shared",
  "microsoft help",
  "microsoft windows",
  "microsoft corporation",
  "dotnet",
  "packages",
  "programs",
  "virtualstore",
  "d3dscache",
  "connecteddevicesplatform",
  "usoprivate",
  "usoshared",
  "regid.1991-06.com.microsoft",
  "printers",
  "portable devices",
  "application data",
  "desktop",
  "documents",
  "templates",
  "start menu",
  "favorites",
  "pictures",
  "music",
  "videos",
  "my music",
  "my pictures",
  "my videos",
  "recent"
]);
function classifyExcludedName(name2) {
  const normalized = normalizeSoftwareName(name2);
  if (!normalized) return "system-directory";
  if (WINDOWS_NAME_PATTERN.test(normalized)) return "windows";
  if (TEMPORARY_DIRECTORY_NAMES.has(normalized)) return "temporary";
  if (RECYCLE_BIN_DIRECTORY_NAMES.has(normalized)) return "recycle-bin";
  if (SYSTEM_DIRECTORY_NAMES.has(normalized)) return "system-directory";
  if (MICROSOFT_NAME_PATTERN.test(normalized)) return "system-directory";
  if (PACKAGE_MANAGER_DIRECTORY_NAMES.has(normalized)) return "package-manager-cache";
  if (DEVELOPMENT_DIRECTORY_NAMES.has(normalized)) return "development";
  if (CACHE_DIRECTORY_NAMES.has(normalized)) return "cache";
  return void 0;
}
function cleanDirs(values) {
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const value of values) {
    const normalized = normalizePath(value ?? "");
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}
function buildExclusionContext(env) {
  const localAppData = env.localAppData ?? "";
  const windowsDir = env.windowsDir ?? "";
  const userProfile = env.userProfile ?? "";
  const drives = /* @__PURE__ */ new Set();
  for (const drive of env.drives ?? []) {
    if (drive) drives.add(drive.replace(/[\\/]+$/, "").toUpperCase());
  }
  if (env.systemDrive) drives.add(env.systemDrive.replace(/[\\/]+$/, "").toUpperCase());
  const windowsDirs = cleanDirs([windowsDir, windowsDir ? win322.join(windowsDir, "System32") : ""]);
  const dataDirs = cleanDirs([
    env.dataDir,
    localAppData ? win322.join(localAppData, "CordClean") : "",
    env.appData ? win322.join(env.appData, "CordClean") : ""
  ]);
  const tempDirs = cleanDirs([
    localAppData ? win322.join(localAppData, "Temp") : "",
    windowsDir ? win322.join(windowsDir, "Temp") : "",
    userProfile ? win322.join(userProfile, "AppData", "Local", "Temp") : "",
    ...env.tempDirs ?? []
  ]);
  const recycleBinDirs = cleanDirs([...drives].map((drive) => win322.join(drive, "$Recycle.Bin")));
  return { dataDirs, windowsDirs, tempDirs, recycleBinDirs };
}
function classifyExcludedPath(candidatePath, context) {
  const target = normalizePath(candidatePath);
  if (!target) return void 0;
  const groups = [
    ["cordclean-data", context.dataDirs],
    ["temporary", context.tempDirs],
    ["recycle-bin", context.recycleBinDirs],
    ["windows", context.windowsDirs]
  ];
  for (const [reason, roots] of groups) {
    for (const root of roots) {
      if (root && isSubPath(root, target)) return reason;
    }
  }
  return void 0;
}
function judgeSuspectDirectory(candidate, context) {
  if (candidate.isLink) return { suspect: false, skipReason: "link" };
  const name2 = (candidate.name ?? "").trim();
  if (name2.length < SUSPECT_MIN_NAME_LENGTH) return { suspect: false, skipReason: "too-short" };
  const nameExclusion = classifyExcludedName(name2);
  if (nameExclusion) return { suspect: false, skipReason: "excluded-name", exclusion: nameExclusion };
  if (candidate.path) {
    const pathExclusion = classifyExcludedPath(candidate.path, context.exclusions);
    if (pathExclusion) return { suspect: false, skipReason: "excluded-path", exclusion: pathExclusion };
  }
  const match = findInstalledSoftwareMatch(name2, context.index);
  if (match) return { suspect: false, skipReason: "installed-match", match };
  const ageDays = ageDaysFromMtime(candidate.mtimeMs, context.now ?? Date.now());
  if (ageDays === void 0) return { suspect: false, skipReason: "invalid-age" };
  if (!isSuspectAge(ageDays, context.minAgeDays ?? SUSPECT_MAX_AGE_DAYS)) {
    return { suspect: false, skipReason: "too-new", ageDays };
  }
  return { suspect: true, ageDays };
}
var ROOT_KIND_LABEL = {
  "program-files": "\u7A0B\u5E8F\u76EE\u5F55",
  "local-programs": "\u7528\u6237\u7EA7\u7A0B\u5E8F\u76EE\u5F55",
  "program-data": "\u53D1\u5E03\u8005\u76EE\u5F55",
  "local-appdata": "\u5E94\u7528\u6570\u636E\u76EE\u5F55",
  "roaming-appdata": "\u6F2B\u6E38\u5E94\u7528\u6570\u636E\u76EE\u5F55"
};
function formatSuspectNote(detail, installedCount) {
  const kindLabel = ROOT_KIND_LABEL[detail.rootKind] ?? "\u76EE\u5F55";
  const location = detail.rootKind === "program-data" ? `${detail.rootLabel} \u7684\u53D1\u5E03\u8005\u76EE\u5F55\u5C42` : detail.rootLabel;
  const compared = installedCount > 0 ? `${installedCount} \u4E2A\u5DF2\u5B89\u88C5\u8F6F\u4EF6` : "\u5DF2\u89E3\u6790\u7684\u5378\u8F7D\u9879";
  return `\u7591\u4F3C\u6B8B\u7559${kindLabel}\uFF1A\u76EE\u5F55\u540D\u300C${detail.name}\u300D\u4E0E ${compared}\uFF08\u663E\u793A\u540D/\u53D1\u5E03\u8005/\u5B89\u88C5\u8DEF\u5F84\uFF09\u5747\u65E0\u5339\u914D\uFF1B\u6700\u540E\u4FEE\u6539\u8DDD\u4ECA ${formatAgeDays(detail.ageDays)}\uFF1B\u4F4D\u4E8E ${location}\uFF1B\u4EC5\u63D0\u793A\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u5220\u9664\uFF0C\u8BF7\u4EBA\u5DE5\u786E\u8BA4`;
}
function toSuspectDraft(suspect, installedCount) {
  return {
    path: suspect.path,
    title: suspect.name,
    kind: "directory",
    size: 0,
    risk: "risky",
    defaultSelected: false,
    recommended: false,
    note: formatSuspectNote(suspect, installedCount),
    meta: {
      root: suspect.rootLabel,
      rootKind: suspect.rootKind,
      ageDays: suspect.ageDays,
      installedCount,
      reason: "no-installed-software-match"
    }
  };
}

// packages/plugins/leftovers/src/index.ts
var UNINSTALL_ROOTS = [
  "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
  "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
  "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
  "HKCU\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall"
];
var SUSPECT_MAX_ITEMS = 50;
var UNINSTALL_FIELDS = [
  ["displayName", "DisplayName"],
  ["version", "DisplayVersion"],
  ["publisher", "Publisher"],
  ["installLocation", "InstallLocation"],
  ["uninstallString", "UninstallString"],
  ["displayIcon", "DisplayIcon"]
];
var Config = import_schemastery.default.object({
  includeRegistry: import_schemastery.default.boolean().default(true).description("\u5206\u6790\u6CE8\u518C\u8868\u5378\u8F7D\u9879\uFF0C\u627E\u51FA\u5B89\u88C5\u76EE\u5F55\u6216\u5378\u8F7D\u7A0B\u5E8F\u5DF2\u4E22\u5931\u7684\u6B8B\u7559\u9879\uFF08\u6E05\u7406\u524D\u81EA\u52A8\u5BFC\u51FA .reg \u5907\u4EFD\uFF09"),
  includeDirectories: import_schemastery.default.boolean().default(true).description(
    "\u5728 Program Files / AppData / %PROGRAMDATA% \u4E0B\u63D0\u793A\u7591\u4F3C\u6B8B\u7559\u76EE\u5F55\uFF08\u53EA\u505A\u63D0\u793A\uFF0C\u6C38\u8FDC\u4E0D\u4F1A\u88AB\u5220\u9664\uFF1B\u7CFB\u7EDF\u76EE\u5F55\u3001Temp\u3001\u56DE\u6536\u7AD9\u3001\u5305\u7BA1\u7406\u5668\u7F13\u5B58\u4E0E CordClean \u81EA\u8EAB\u6570\u636E\u76EE\u5F55\u4F1A\u88AB\u6392\u9664\uFF09"
  ),
  backupDir: import_schemastery.default.string().default("").description("\u6CE8\u518C\u8868\u5907\u4EFD\u76EE\u5F55\uFF0C\u7559\u7A7A\u8868\u793A\u4F7F\u7528\u6570\u636E\u76EE\u5F55\u4E0B\u7684 backups \u6587\u4EF6\u5939")
});
function toPsRegistryPath(key) {
  return key.replace(/^HKLM\\/i, "HKLM:\\").replace(/^HKCU\\/i, "HKCU:\\");
}
function normalizeKeyPath(key) {
  return key.trim().replace(/[\\/]+$/, "").replace(/^HKLM\\/i, "HKEY_LOCAL_MACHINE\\").replace(/^HKCU\\/i, "HKEY_CURRENT_USER\\");
}
function buildEnumerationScript(roots) {
  const blocks = roots.map((root) => {
    const psRoot = toPsRegistryPath(root).replace(/'/g, "''");
    const rootLiteral = root.replace(/'/g, "''");
    return `
$rootStatus = 'scanned'
$rootReason = ''
try {
  $key = Get-Item -LiteralPath '${psRoot}' -ErrorAction Stop
  if ($key) {
    foreach ($sub in $key.GetSubKeyNames()) {
      $child = $null
      try { $child = $key.OpenSubKey($sub) } catch { $rootStatus = 'incomplete'; $rootReason = $_.Exception.Message; continue }
      if ($child) {
        $out += [pscustomobject]@{
          key = $key.Name + '\\' + $sub
${UNINSTALL_FIELDS.map(([field, valueName]) => `          ${field} = [string]$child.GetValue('${valueName}')`).join("\n")}
        }
        $child.Close()
      } else {
        $rootStatus = 'incomplete'
        $rootReason = "\u65E0\u6CD5\u6253\u5F00\u6CE8\u518C\u8868\u5B50\u952E\uFF1A$sub"
      }
    }
  } else { $rootStatus = 'unsupported'; $rootReason = '\u6CE8\u518C\u8868\u952E\u4E0D\u5B58\u5728' }
} catch {
  $rootReason = $_.Exception.Message
  if ($_.FullyQualifiedErrorId -match 'PathNotFound|ItemNotFound') { $rootStatus = 'unsupported' } else { $rootStatus = 'inaccessible' }
}
$coverage += [pscustomobject]@{ root = '${rootLiteral}'; status = $rootStatus; reason = $rootReason }`;
  }).join("\n");
  return [
    "$ErrorActionPreference = 'Stop'",
    "$out = @()",
    "$coverage = @()",
    blocks,
    "ConvertTo-Json -InputObject ([pscustomobject]@{ entries = @($out); coverage = @($coverage) }) -Compress -Depth 4"
  ].join("\n");
}
function parseJsonResult(text) {
  const trimmed = text.trim();
  if (!trimmed) return void 0;
  try {
    return JSON.parse(trimmed);
  } catch {
    return void 0;
  }
}
function str(value) {
  return value === void 0 || value === null ? "" : String(value);
}
function toEntry(raw) {
  const key = normalizeKeyPath(str(raw?.key));
  if (!key) return void 0;
  const entry = {
    key,
    displayName: str(raw?.displayName).trim(),
    version: str(raw?.version).trim(),
    publisher: str(raw?.publisher).trim(),
    installLocation: str(raw?.installLocation).trim(),
    uninstallString: str(raw?.uninstallString).trim(),
    displayIcon: str(raw?.displayIcon).trim()
  };
  return entry;
}
async function collectRootWithReg(root) {
  const subKeys = parseRegSubKeys(await regQuery(root));
  const entries = await mapLimit(subKeys, 6, async (key) => {
    const output = await regQuery(key);
    if (!output) return void 0;
    const values = /* @__PURE__ */ new Map();
    for (const value of parseRegValues(output)) values.set(value.name.toLowerCase(), value.value);
    const entry = {
      key: normalizeKeyPath(key),
      displayName: (values.get("displayname") ?? "").trim(),
      version: (values.get("displayversion") ?? "").trim(),
      publisher: (values.get("publisher") ?? "").trim(),
      installLocation: (values.get("installlocation") ?? "").trim(),
      uninstallString: (values.get("uninstallstring") ?? "").trim(),
      displayIcon: (values.get("displayicon") ?? "").trim()
    };
    return entry;
  });
  return entries.filter((entry) => !!entry);
}
function looksGarbled(entry) {
  return /\uFFFD/.test(entry.displayName + entry.publisher + entry.installLocation);
}
async function collectWithPowerShell(roots) {
  const result = await powershell(buildEnumerationScript(roots), { timeout: 6e4 });
  if (!result.ok) return void 0;
  const parsed2 = parseJsonResult(result.stdout);
  if (!parsed2 || typeof parsed2 !== "object" || Array.isArray(parsed2)) return void 0;
  const entries = [];
  const rawEntries = Array.isArray(parsed2.entries) ? parsed2.entries : parsed2.entries ? [parsed2.entries] : [];
  for (const raw of rawEntries) {
    const entry = toEntry(raw);
    if (entry) entries.push(entry);
  }
  const rawCoverage = Array.isArray(parsed2.coverage) ? parsed2.coverage : parsed2.coverage ? [parsed2.coverage] : [];
  const rootCoverage = rawCoverage.flatMap((item) => {
    const root = typeof item?.root === "string" ? item.root : "";
    const status = item?.status;
    if (!root || !["scanned", "inaccessible", "unsupported", "incomplete"].includes(status)) return [];
    return [{ root, status, ...typeof item?.reason === "string" && item.reason ? { reason: item.reason } : {} }];
  });
  return { entries, rootCoverage };
}
async function collectUninstallEntries(options = {}) {
  const roots = options.roots?.length ? options.roots : UNINSTALL_ROOTS;
  const warnings = [];
  let powerShellCoverage = [];
  try {
    const result = await collectWithPowerShell(roots);
    if (result) {
      powerShellCoverage = result.rootCoverage;
      if (powerShellCoverage.length !== roots.length) {
        warnings.push("PowerShell \u5378\u8F7D\u9879\u679A\u4E3E\u7684\u9010\u6839\u8986\u76D6\u8BC1\u636E\u6570\u91CF\u4E0D\u5B8C\u6574");
        for (const root of roots) {
          if (!powerShellCoverage.some((item) => item.root.toLowerCase() === root.toLowerCase())) {
            powerShellCoverage.push({ root, status: "incomplete", reason: "\u672A\u53D6\u5F97\u8BE5\u6CE8\u518C\u8868\u6839\u7684\u679A\u4E3E\u72B6\u6001" });
          }
        }
      }
      const failedRoots = powerShellCoverage.filter((item) => item.status === "inaccessible" || item.status === "incomplete");
      for (const failed of failedRoots) warnings.push(`${failed.root}\uFF1A${failed.reason || failed.status}`);
      if (!warnings.length) return { entries: result.entries, source: "powershell", rootCoverage: powerShellCoverage, warnings };
    } else {
      warnings.push("PowerShell \u8BFB\u53D6\u6CE8\u518C\u8868\u5931\u8D25\uFF0C\u672A\u53D6\u5F97\u9010\u6839\u8986\u76D6\u8BC1\u636E");
    }
  } catch (error) {
    warnings.push(`PowerShell \u8BFB\u53D6\u6CE8\u518C\u8868\u5931\u8D25\uFF1A${errorMessage(error)}`);
  }
  const collected = [];
  for (const root of roots) {
    try {
      collected.push(...await collectRootWithReg(root));
    } catch (error) {
      warnings.push(`reg.exe \u8BFB\u53D6 ${root} \u5931\u8D25\uFF1A${errorMessage(error)}`);
    }
  }
  const garbled = collected.some(looksGarbled);
  if (garbled) warnings.push("reg.exe \u8F93\u51FA\u7684\u4E2D\u6587\u51FA\u73B0\u4E71\u7801\uFF08GBK \u7F16\u7801\uFF09\uFF0C\u5EFA\u8BAE\u542F\u7528 PowerShell \u8BFB\u53D6\u8DEF\u5F84");
  const rootCoverage = roots.map((root) => {
    const existing = powerShellCoverage.find((item) => item.root.toLowerCase() === root.toLowerCase());
    return existing && existing.status !== "scanned" ? existing : { root, status: "incomplete", reason: "reg.exe \u515C\u5E95\u6CA1\u6709\u9010\u6839\u8986\u76D6\u8BC1\u660E" };
  });
  return { entries: collected, source: "reg", rootCoverage, warnings };
}
function expandEnvVars(input, env) {
  return input.replace(/%([^%]+)%/g, (_all, name2) => env.get(String(name2)) ?? "");
}
function cleanPathValue(raw, env) {
  let text = expandEnvVars(raw ?? "", env).trim();
  if (!text) return "";
  if (/^".*"$/.test(text) || /^'.*'$/.test(text)) text = text.slice(1, -1).trim();
  text = text.trim().replace(/\\+$/, "");
  if (!text || !isAbsolutePath(text)) return "";
  try {
    return normalizePath(text);
  } catch {
    return "";
  }
}
function extractExePath(raw, env) {
  let text = expandEnvVars(raw ?? "", env).trim();
  if (!text) return void 0;
  text = text.replace(/,\s*-?\d+\s*$/, "").trim();
  if (!text) return void 0;
  let candidate;
  if (text.startsWith('"') || text.startsWith("'")) {
    const quote = text[0];
    const end = text.indexOf(quote, 1);
    candidate = end > 1 ? text.slice(1, end) : text.slice(1);
  } else {
    const match = /^(.*?\.exe)(?:[\s,]|$)/i.exec(text);
    candidate = match ? match[1] : text.split(/\s+/)[0] ?? "";
  }
  candidate = candidate.trim().replace(/^["']|["']$/g, "").trim();
  if (!/\.exe$/i.test(candidate)) return void 0;
  if (!isAbsolutePath(candidate)) return void 0;
  try {
    return normalizePath(candidate);
  } catch {
    return void 0;
  }
}
async function probeResidualPath(target) {
  try {
    await fs2.lstat(toLongPath(target));
    return { status: "exists" };
  } catch (error) {
    const code = error.code;
    if (code === "ENOENT" || code === "ENOTDIR") return { status: "missing", error };
    return { status: "unknown", error };
  }
}
async function detectResidual(entry, env, options = {}) {
  const probe = options.probe ?? probeResidualPath;
  const inspect = async (target) => {
    const result = await probe(target);
    if (result.status === "unknown") options.onUnverifiable?.(target, result.error ?? new Error("\u8DEF\u5F84\u72B6\u6001\u672A\u77E5"));
    return result.status;
  };
  const installDir = cleanPathValue(entry.installLocation, env);
  if (installDir) {
    const state = await inspect(installDir);
    if (state === "missing") return { kind: "install-dir", detail: installDir };
  }
  for (const raw of [entry.uninstallString, entry.displayIcon]) {
    const exe = extractExePath(raw, env);
    if (!exe) continue;
    const state = await inspect(exe);
    if (state === "missing") return { kind: "uninstaller", detail: exe };
  }
  return void 0;
}
var SKIP_REASON_LABELS = {
  link: "\u94FE\u63A5/\u4E0D\u53EF\u8BFB",
  "too-short": "\u540D\u79F0\u8FC7\u77ED",
  "excluded-name": "\u7CFB\u7EDF/\u7F13\u5B58/\u5F00\u53D1\u76EE\u5F55",
  "excluded-path": "\u53D7\u4FDD\u62A4\u4F4D\u7F6E",
  "installed-match": "\u5DF2\u5B89\u88C5\u8F6F\u4EF6\u5339\u914D",
  "invalid-age": "\u65F6\u95F4\u5F02\u5E38",
  "too-new": "\u672A\u6EE1\u5E74\u9F84\u9608\u503C"
};
function describeSuspectSkips(skipped) {
  return Object.entries(skipped).filter(([, count]) => (count ?? 0) > 0).map(([reason, count]) => `${SKIP_REASON_LABELS[reason] ?? reason}=${count}`).join("\uFF0C");
}
function exclusionsForEnv(env) {
  return buildExclusionContext({
    dataDir: env.dataDir,
    windowsDir: env.windowsDir,
    localAppData: env.localAppData,
    appData: env.appData,
    userProfile: env.userProfile,
    systemDrive: env.systemDrive,
    drives: env.drives,
    tempDirs: [env.get("TEMP"), env.get("TMP")]
  });
}
async function findSuspectDirectories(options) {
  const minAgeDays = options.minAgeDays ?? SUSPECT_MAX_AGE_DAYS;
  const maxItems = options.maxItems ?? SUSPECT_MAX_ITEMS;
  const roots = (options.roots?.length ? options.roots : defaultSuspectRoots(options.env)).map((root) => ({
    label: root.label,
    path: root.path,
    kind: root.kind ?? "program-files"
  }));
  const index = buildInstalledSoftwareIndex(options.entries);
  const exclusions = exclusionsForEnv(options.env);
  const now = Date.now();
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  const stats = {
    index: {
      displayNames: index.displayNames.length,
      publishers: index.publishers.length,
      installDirs: index.installDirs.length
    },
    roots: [],
    skipped: {},
    matched: 0,
    suspectTotal: 0,
    truncated: false
  };
  const countSkip = (reason) => {
    stats.skipped[reason] = (stats.skipped[reason] ?? 0) + 1;
  };
  for (const root of roots) {
    if (!root.path) continue;
    const rootStat = { label: root.label, path: root.path, readable: false, candidates: 0, suspects: 0, skippedLinks: 0, skippedLinkSamples: [], unreadableEntries: 0, unreadableSamples: [] };
    let dirents;
    try {
      const rootInfo = await fs2.lstat(toLongPath(root.path));
      if (rootInfo.isSymbolicLink()) {
        rootStat.excluded = true;
        rootStat.error = "\u626B\u63CF\u6839\u4E3A\u7B26\u53F7\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\uFF0C\u4E0D\u8DDF\u968F\u626B\u63CF";
        rootStat.skippedLinks++;
        rootStat.skippedLinkSamples.push(root.path);
        stats.roots.push(rootStat);
        continue;
      }
      if (!rootInfo.isDirectory()) {
        rootStat.unsupported = true;
        rootStat.errorCode = "ENOTDIR";
        rootStat.error = "\u626B\u63CF\u6839\u76EE\u6807\u4E0D\u662F\u76EE\u5F55";
        stats.roots.push(rootStat);
        continue;
      }
      dirents = await fs2.readdir(toLongPath(root.path), { withFileTypes: true });
      rootStat.readable = true;
    } catch (error) {
      const code = error.code;
      rootStat.errorCode = code;
      rootStat.error = errorMessage(error);
      stats.roots.push(rootStat);
      continue;
    }
    for (const dirent of dirents) {
      if (dirent.isSymbolicLink()) {
        countSkip("link");
        rootStat.skippedLinks++;
        if (rootStat.skippedLinkSamples.length < 20) rootStat.skippedLinkSamples.push(path.join(root.path, dirent.name));
        continue;
      }
      if (!dirent.isDirectory()) continue;
      rootStat.candidates++;
      const full = path.join(root.path, dirent.name);
      const key = pathKey(full);
      if (seen.has(key)) continue;
      seen.add(key);
      let stat;
      try {
        stat = await fs2.lstat(toLongPath(full));
      } catch (error) {
        rootStat.unreadableEntries++;
        if (rootStat.unreadableSamples.length < 20) rootStat.unreadableSamples.push({ path: full, error: errorMessage(error) });
        continue;
      }
      if (!stat.isDirectory() || stat.isSymbolicLink()) {
        countSkip("link");
        rootStat.skippedLinks++;
        if (rootStat.skippedLinkSamples.length < 20) rootStat.skippedLinkSamples.push(full);
        continue;
      }
      const decision = judgeSuspectDirectory(
        { path: full, name: dirent.name, rootKind: root.kind, mtimeMs: stat.mtimeMs },
        { index, exclusions, now, minAgeDays }
      );
      if (!decision.suspect) {
        countSkip(decision.skipReason ?? "too-new");
        if (decision.skipReason === "installed-match") stats.matched++;
        continue;
      }
      rootStat.suspects++;
      found.push({
        path: full,
        name: dirent.name,
        root: root.label,
        rootKind: root.kind,
        ageDays: decision.ageDays ?? 0,
        mtimeMs: stat.mtimeMs
      });
    }
    stats.roots.push(rootStat);
  }
  found.sort((left, right) => right.ageDays - left.ageDays || left.path.localeCompare(right.path));
  stats.suspectTotal = found.length;
  stats.truncated = found.length > maxItems;
  options.onStats?.(stats);
  return found.slice(0, maxItems);
}
function resolveBackupDir(env, configured) {
  const custom = (configured ?? "").trim();
  return custom ? path.resolve(custom) : path.join(env.dataDir, "backups");
}
var index_default = defineCleanerPlugin({
  name: "leftovers",
  version: "1.0.0",
  description: "\u6BD4\u5BF9\u6CE8\u518C\u8868\u5378\u8F7D\u9879\u4E0E\u5B9E\u9645\u5B89\u88C5\u76EE\u5F55\uFF0C\u627E\u51FA\u5DF2\u5378\u8F7D\u8F6F\u4EF6\u7684\u6B8B\u7559\uFF08\u6CE8\u518C\u8868\u9879\u53EF\u5907\u4EFD\u6E05\u7406\uFF0C\u76EE\u5F55\u53EA\u505A\u63D0\u793A\uFF09",
  tasks: ["leftovers"],
  inject: ["cleaner", "system"],
  Config,
  setup(ctx, config) {
    const env = ctx.system.env;
    const includeRegistry = () => config?.includeRegistry !== false;
    const includeDirectories = () => config?.includeDirectories !== false;
    ctx.effect(
      () => ctx.cleaner.define({
        id: "leftovers",
        name: "\u5E94\u7528\u6B8B\u7559",
        description: "\u627E\u51FA\u5DF2\u5378\u8F7D\u8F6F\u4EF6\u7559\u4E0B\u7684\u6CE8\u518C\u8868\u5378\u8F7D\u9879\u4E0E\u7591\u4F3C\u6B8B\u7559\u76EE\u5F55\uFF08\u76EE\u5F55\u4EC5\u63D0\u793A\uFF0C\u6C38\u4E0D\u5220\u9664\uFF09",
        category: "apps",
        risk: "risky",
        icon: "puzzle",
        defaultSelected: false,
        estimatedMs: 6e3,
        targets: [...UNINSTALL_ROOTS, ...defaultSuspectRoots(env).map((root) => root.path)].filter(Boolean),
        tips: [
          "\u6E05\u7406\u6CE8\u518C\u8868\u524D\u4F1A\u81EA\u52A8\u5BFC\u51FA .reg \u5907\u4EFD",
          "\u76EE\u5F55\u7C7B\u6B8B\u7559\u53EA\u505A\u63D0\u793A\uFF0C\u6C38\u8FDC\u4E0D\u4F1A\u88AB\u5220\u9664\uFF0C\u5EFA\u8BAE\u4EBA\u5DE5\u786E\u8BA4",
          "\u76EE\u5F55\u626B\u63CF\u8986\u76D6 Program Files\uFF08\u542B x86\uFF09\u3001%LOCALAPPDATA%\u3001%APPDATA%\u3001%LOCALAPPDATA%\\Programs \u4E0E %PROGRAMDATA%",
          "\u7CFB\u7EDF\u76EE\u5F55\u3001Temp\u3001\u56DE\u6536\u7AD9\u3001\u5305\u7BA1\u7406\u5668\u7F13\u5B58\uFF08node_modules/.pnpm \u7B49\uFF09\u4E0E CordClean \u81EA\u8EAB\u6570\u636E\u76EE\u5F55\u4F1A\u88AB\u81EA\u52A8\u6392\u9664\uFF0C\u907F\u514D\u8BEF\u62A5"
        ],
        async scan(scan) {
          scan.throwIfAborted();
          const collection = includeRegistry() || includeDirectories() ? await collectUninstallEntries() : { entries: [], source: "powershell", rootCoverage: [], warnings: [] };
          for (const warning of collection.warnings) {
            scan.logger.warn(warning);
            scan.markIncomplete(`\u5378\u8F7D\u9879\u6CE8\u518C\u8868\u679A\u4E3E\u5B58\u5728\u8B66\u544A\uFF1A${warning}`);
          }
          if (includeRegistry() || includeDirectories()) {
            for (const root of collection.rootCoverage) {
              scan.reportRoot(root.root, root.status, root.reason);
              if (root.status === "inaccessible" || root.status === "incomplete") scan.markIncomplete(`\u5378\u8F7D\u9879\u6CE8\u518C\u8868\u6839\u679A\u4E3E\u4E0D\u5B8C\u6574\uFF1A${root.reason ?? root.root}`, root.root);
            }
          } else {
            for (const root of UNINSTALL_ROOTS) scan.reportRoot(root, "excluded", "\u5E94\u7528\u6B8B\u7559\u6CE8\u518C\u8868\u6570\u636E\u6E90\u672A\u542F\u7528");
          }
          if (includeRegistry() || includeDirectories()) {
            scan.logger.info(
              `\u5DF2\u89E3\u6790 ${collection.entries.length} \u4E2A\u6CE8\u518C\u8868\u5378\u8F7D\u9879\uFF08\u6765\u6E90\uFF1A${collection.source === "powershell" ? "PowerShell" : "reg.exe"}\uFF09`
            );
          }
          if (includeRegistry()) {
            for (const entry of collection.entries) {
              scan.throwIfAborted();
              const residual = await detectResidual(entry, scan.env, {
                onUnverifiable: (target, error) => {
                  const code = error?.code;
                  const message = `\u65E0\u6CD5\u786E\u8BA4\u5B89\u88C5/\u5378\u8F7D\u8DEF\u5F84\u662F\u5426\u5B58\u5728\uFF0C\u5DF2\u8DF3\u8FC7\u6B8B\u7559\u5224\u5B9A\uFF1A${errorMessage(error)}`;
                  scan.markIncomplete(message, entry.key);
                  scan.addError({ path: target, message, code });
                }
              });
              if (!residual) continue;
              const meta = {
                displayName: entry.displayName || entry.key.slice(entry.key.lastIndexOf("\\") + 1),
                publisher: entry.publisher,
                version: entry.version,
                installLocation: entry.installLocation
              };
              if (residual.kind === "install-dir") {
                scan.emit({
                  path: entry.key,
                  title: meta.displayName,
                  kind: "registry",
                  size: 0,
                  risk: "caution",
                  defaultSelected: false,
                  note: `\u5B89\u88C5\u76EE\u5F55\u5DF2\u4E0D\u5B58\u5728\uFF1A${residual.detail}`,
                  meta
                });
              } else {
                scan.emit({
                  path: entry.key,
                  title: meta.displayName,
                  kind: "registry",
                  size: 0,
                  risk: "risky",
                  defaultSelected: false,
                  note: `\u5378\u8F7D\u7A0B\u5E8F\u4E22\u5931\uFF1A${residual.detail}`,
                  meta
                });
              }
            }
          }
          if (!includeDirectories()) {
            for (const root of defaultSuspectRoots(scan.env)) scan.reportRoot(root.path, "excluded", "\u914D\u7F6E\u5DF2\u5173\u95ED\u7591\u4F3C\u6B8B\u7559\u76EE\u5F55\u626B\u63CF");
          }
          if (includeDirectories()) {
            scan.throwIfAborted();
            const suspectRoots = defaultSuspectRoots(scan.env);
            if (!suspectRoots.length) scan.markIncomplete("\u5F53\u524D\u73AF\u5883\u672A\u63D0\u4F9B\u4EFB\u4F55\u53EF\u7528\u7684\u5E94\u7528\u6B8B\u7559\u76EE\u5F55\u626B\u63CF\u6839");
            let stats;
            const suspects = await findSuspectDirectories({
              env: scan.env,
              entries: collection.entries,
              roots: suspectRoots,
              // 多取一条用于判断是否超上限（真实上报仍按 SUSPECT_MAX_ITEMS 截断）
              maxItems: SUSPECT_MAX_ITEMS + 1,
              onStats: (value) => {
                stats = value;
              }
            });
            if (stats) {
              for (const root of stats.roots) {
                if (root.excluded) {
                  scan.reportRoot(root.path, "excluded", root.error ?? "\u626B\u63CF\u6839\u88AB\u5B89\u5168\u7B56\u7565\u6392\u9664");
                } else if (root.unsupported || root.errorCode === "ENOENT" || root.errorCode === "ENOTDIR") {
                  scan.reportRoot(root.path, "unsupported", root.error ?? "\u53EF\u9009\u6B8B\u7559\u626B\u63CF\u6839\u5728\u672C\u673A\u4E0D\u5B58\u5728");
                } else if (root.readable) {
                  scan.reportRoot(root.path, root.unreadableEntries ? "incomplete" : "scanned", root.unreadableEntries ? `${root.unreadableEntries} \u4E2A\u5B50\u76EE\u5F55\u5143\u6570\u636E\u65E0\u6CD5\u8BFB\u53D6` : void 0);
                  if (root.unreadableEntries) {
                    scan.markIncomplete(`\u6B8B\u7559\u76EE\u5F55\u6839\u6709 ${root.unreadableEntries} \u4E2A\u5B50\u76EE\u5F55\u65E0\u6CD5\u8BFB\u53D6`, root.path);
                    for (const sample of root.unreadableSamples) scan.addError({ path: sample.path, message: `\u65E0\u6CD5\u8BFB\u53D6\u6B8B\u7559\u5019\u9009\u76EE\u5F55\u5143\u6570\u636E\uFF1A${sample.error}` });
                    if (root.unreadableEntries > root.unreadableSamples.length) scan.addErrorCount(root.unreadableEntries - root.unreadableSamples.length);
                  }
                } else {
                  scan.reportRoot(root.path, "inaccessible", root.error ?? "\u626B\u63CF\u6839\u65E0\u6CD5\u8BBF\u95EE");
                  scan.markIncomplete(`\u6B8B\u7559\u76EE\u5F55\u626B\u63CF\u6839\u65E0\u6CD5\u8BBF\u95EE\uFF1A${root.error ?? root.path}`, root.path);
                }
                for (const linkPath of root.skippedLinkSamples) scan.markExcluded(linkPath, "\u94FE\u63A5/\u91CD\u89E3\u6790\u70B9\u4E0D\u8DDF\u968F\u626B\u63CF");
                if (root.skippedLinks > root.skippedLinkSamples.length) scan.markExcludedCount(root.skippedLinks - root.skippedLinkSamples.length);
              }
              scan.logger.info(
                `\u76EE\u5F55\u6BD4\u5BF9\u7D22\u5F15\uFF08\u5DF2\u53BB\u91CD\uFF09\uFF1A\u8F6F\u4EF6\u540D ${stats.index.displayNames} \u4E2A\uFF0C\u53D1\u5E03\u8005 ${stats.index.publishers} \u4E2A\uFF0C\u5B89\u88C5\u76EE\u5F55 ${stats.index.installDirs} \u4E2A`
              );
              for (const root of stats.roots) {
                scan.logger.info(
                  `  \u626B\u63CF\u6839 ${root.label}\uFF1A\u5019\u9009\u76EE\u5F55 ${root.candidates} \u4E2A\uFF0C\u547D\u4E2D ${root.suspects} \u4E2A${root.excluded ? "\uFF08\u94FE\u63A5\u6839\u5DF2\u6392\u9664\uFF09" : root.readable ? "" : "\uFF08\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u8BFB\uFF0C\u5DF2\u8DF3\u8FC7\uFF09"}`
                );
              }
              const otherSkips = { ...stats.skipped };
              delete otherSkips["installed-match"];
              const skippedText = describeSuspectSkips(otherSkips);
              scan.logger.info(
                `\u7591\u4F3C\u6B8B\u7559\u76EE\u5F55\uFF1A\u547D\u4E2D ${stats.suspectTotal} \u4E2A\uFF08\u4EC5\u63D0\u793A\uFF0C\u4E0D\u53C2\u4E0E\u6E05\u7406\uFF09\uFF1B\u5DF2\u5B89\u88C5\u8F6F\u4EF6\u5339\u914D ${stats.matched} \u4E2A${skippedText ? `\uFF1B\u5176\u4F59\u8DF3\u8FC7\uFF1A${skippedText}` : ""}`
              );
            }
            if (suspects.length > SUSPECT_MAX_ITEMS) {
              scan.markIncomplete(`\u7591\u4F3C\u6B8B\u7559\u76EE\u5F55\u8D85\u8FC7 ${SUSPECT_MAX_ITEMS} \u4E2A\uFF0C\u7ED3\u679C\u5DF2\u622A\u65AD`);
              scan.addError({
                path: suspectRoots[0]?.path ?? scan.env.programFiles,
                message: `\u7591\u4F3C\u6B8B\u7559\u76EE\u5F55\u8D85\u8FC7 ${SUSPECT_MAX_ITEMS} \u4E2A\uFF0C\u4EC5\u4E0A\u62A5\u6700\u65E7\u7684 ${SUSPECT_MAX_ITEMS} \u4E2A`
              });
            }
            const installedCount = collection.entries.length;
            for (const suspect of suspects.slice(0, SUSPECT_MAX_ITEMS)) {
              scan.throwIfAborted();
              scan.emit(
                toSuspectDraft(
                  {
                    path: suspect.path,
                    name: suspect.name,
                    rootLabel: suspect.root,
                    rootKind: suspect.rootKind,
                    ageDays: suspect.ageDays,
                    mtimeMs: suspect.mtimeMs
                  },
                  installedCount
                )
              );
            }
          }
        },
        async clean(items, cleanCtx) {
          const results = [];
          const backupDir = resolveBackupDir(cleanCtx.env, config?.backupDir);
          const stamp = Date.now();
          let index = 0;
          for (const item of items) {
            if (cleanCtx.signal.aborted) break;
            if (item.kind !== "registry") {
              results.push({
                itemId: item.id,
                path: item.path,
                ok: false,
                bytes: 0,
                error: "\u76EE\u5F55\u7C7B\u6B8B\u7559\u4EC5\u63D0\u793A\uFF0C\u4E0D\u53C2\u4E0E\u6E05\u7406\uFF08\u8BF7\u4EBA\u5DE5\u786E\u8BA4\u540E\u624B\u52A8\u5904\u7406\uFF09"
              });
              continue;
            }
            if (cleanCtx.dryRun) {
              results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 });
              continue;
            }
            index++;
            const file = path.join(backupDir, `leftovers-${stamp}-${index}.reg`);
            try {
              await ensureBackupDir(path.dirname(file));
              if (!await regExport(item.path, file)) {
                results.push({
                  itemId: item.id,
                  path: item.path,
                  ok: false,
                  bytes: 0,
                  error: "\u5BFC\u51FA\u6CE8\u518C\u8868\u5907\u4EFD\u5931\u8D25\uFF0C\u5DF2\u8DF3\u8FC7\u8BE5\u952E\uFF08\u53EF\u80FD\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF09"
                });
                continue;
              }
              cleanCtx.logger.info(`\u5DF2\u5907\u4EFD\u6CE8\u518C\u8868\u9879\u5230 ${file}`);
              const deleted = await regDeleteKey(item.path);
              if (deleted) {
                cleanCtx.logger.info(`\u5DF2\u5220\u9664\u6CE8\u518C\u8868\u9879 ${item.path}`);
                results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 });
              } else {
                results.push({
                  itemId: item.id,
                  path: item.path,
                  ok: false,
                  bytes: 0,
                  error: "\u5220\u9664\u6CE8\u518C\u8868\u9879\u5931\u8D25\uFF08\u53EF\u80FD\u9700\u8981\u7BA1\u7406\u5458\u6743\u9650\uFF09\uFF0C\u5907\u4EFD\u5DF2\u4FDD\u7559"
                });
              }
            } catch (error) {
              results.push({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: errorMessage(error) });
            }
          }
          return results;
        }
      })
    );
  }
});

// packages/plugins/leftovers/src/worker-entry.ts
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
