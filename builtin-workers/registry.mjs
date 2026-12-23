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

// packages/plugins/registry/src/index.ts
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
function basename(path2) {
  const normalized = path2.replace(/[\\/]+$/, "");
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

// packages/utils/src/walk.ts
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

// packages/plugins/registry/src/orphans.ts
function expandEnvVarsStrict(input, env) {
  let unresolved = false;
  const text = (input ?? "").replace(/%([^%]+)%/g, (_all, name2) => {
    const value = env?.(String(name2));
    if (value === void 0) {
      unresolved = true;
      return `%${name2}%`;
    }
    return value;
  });
  return { text, unresolved };
}
function stripWrappingQuotes(text) {
  const trimmed = text.trim();
  if (trimmed.length >= 2 && (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
function isKnownDrive(list, drive) {
  const upper = drive.trim().toUpperCase();
  return list.some((item) => item.trim().toUpperCase() === upper);
}
function resolveRegistryPath(raw, env, knownDrives) {
  const expanded = expandEnvVarsStrict(raw, env);
  if (expanded.unresolved) return { path: "", network: false, reason: "unresolved-variable" };
  const text = stripWrappingQuotes(expanded.text);
  if (!text) return { path: "", network: false, reason: "no-path-fields" };
  const normalized = normalizePath(text);
  if (!normalized) return { path: "", network: false, reason: "no-path-fields" };
  const network = /^\\\\[^\\?.]/.test(normalized);
  if (network) return { path: normalized, network: true, reason: "network-path" };
  if (!isAbsolutePath(normalized)) return { path: normalized, network: false, reason: "not-absolute" };
  if (knownDrives && knownDrives.length > 0) {
    const drive = /^([a-zA-Z]:)\\/.exec(normalized);
    if (drive && !isKnownDrive(knownDrives, drive[1])) {
      return { path: normalized, network: false, reason: "unknown-drive" };
    }
  }
  return { path: normalized, network: false };
}
function parseUninstallCommand(raw, env, knownDrives) {
  const expanded = expandEnvVarsStrict(raw, env);
  if (expanded.unresolved) return { args: "", reason: "unresolved-variable" };
  const text = expanded.text.trim();
  if (!text) return { args: "", reason: "no-path-fields" };
  let executableRaw = "";
  let args = "";
  if (text.startsWith('"')) {
    const close = text.indexOf('"', 1);
    if (close <= 0) return { args: text, reason: "unparseable-command" };
    executableRaw = text.slice(1, close);
    args = text.slice(close + 1).trim();
  } else {
    const match = /^(.*?\.exe)(?=\s|$)/i.exec(text);
    if (!match) return { args: text, reason: "unparseable-command" };
    executableRaw = match[1];
    args = text.slice(executableRaw.length).trim();
  }
  const resolved = resolveRegistryPath(executableRaw, env, knownDrives);
  if (!resolved.path || resolved.reason) return { args, reason: resolved.reason ?? "unparseable-command" };
  return { executable: resolved.path, args };
}
function isReliablyEncodedField(value) {
  return /^[\x20-\x7E]*$/.test(value);
}
async function probeExists(probe, target) {
  try {
    return await probe(target) !== false;
  } catch {
    return true;
  }
}
function describeOrphanFailure(failure) {
  return failure.reason === "install-location-missing" ? `\u5B89\u88C5\u76EE\u5F55\u5DF2\u4E0D\u5B58\u5728\uFF1A${failure.path}` : `\u5378\u8F7D\u7A0B\u5E8F\u5DF2\u4E0D\u5B58\u5728\uFF1A${failure.path}`;
}
async function detectOrphanUninstall(entries, options) {
  const orphans = [];
  const skipped = [];
  let checkedPaths = 0;
  for (const entry of entries) {
    const key = (entry?.key ?? "").trim();
    if (!key) continue;
    const displayName = (entry?.displayName ?? "").trim();
    if (!displayName) {
      skipped.push({ key, field: "entry", raw: entry?.displayName ?? "", reason: "display-name-empty" });
      continue;
    }
    const installLocation = (entry?.installLocation ?? "").trim();
    const uninstallString = (entry?.uninstallString ?? "").trim();
    if (!installLocation && !uninstallString) {
      skipped.push({ key, field: "entry", raw: "", reason: "no-path-fields" });
      continue;
    }
    const failures = [];
    if (installLocation) {
      const resolved = resolveRegistryPath(installLocation, options.env, options.knownDrives);
      if (!resolved.path || resolved.reason) {
        skipped.push({ key, field: "installLocation", raw: installLocation, reason: resolved.reason ?? "not-absolute" });
      } else {
        checkedPaths++;
        if (!await probeExists(options.exists, resolved.path)) {
          failures.push({ reason: "install-location-missing", path: resolved.path, raw: installLocation });
        }
      }
    }
    if (uninstallString) {
      const parsed2 = parseUninstallCommand(uninstallString, options.env, options.knownDrives);
      if (!parsed2.executable) {
        skipped.push({
          key,
          field: "uninstallString",
          raw: uninstallString,
          reason: parsed2.reason ?? "unparseable-command"
        });
      } else {
        checkedPaths++;
        if (!await probeExists(options.exists, parsed2.executable)) {
          failures.push({ reason: "uninstall-exe-missing", path: parsed2.executable, raw: uninstallString });
        }
      }
    }
    if (failures.length === 0) continue;
    const primary = failures.find((failure) => failure.reason === "uninstall-exe-missing") ?? failures[0];
    orphans.push({
      key,
      displayName,
      reason: primary.reason,
      targetPath: primary.path,
      failures,
      installLocation,
      uninstallString
    });
  }
  return { orphans, checkedPaths, skipped };
}

// packages/plugins/registry/src/index.ts
var UNINSTALL_ROOTS = [
  "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
  "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
  "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
  "HKCU\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall"
];
var APP_PATH_ROOTS = [
  "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths",
  "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths",
  "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths"
];
var DEFAULT_VALUE_NAME = /^\((默认|default)\)$/i;
var Config = import_schemastery.default.object({
  checkUninstall: import_schemastery.default.boolean().default(true).description("\u68C0\u67E5\u65E0\u6548\u5378\u8F7D\u9879\uFF1A\u5B8C\u5168\u7A7A/\u65E0\u6709\u6548\u6807\u8BC6\u7684\u5783\u573E\u952E\uFF0C\u4EE5\u53CA DisplayName \u5B58\u5728\u4F46\u5B89\u88C5\u76EE\u5F55\u6216\u5378\u8F7D\u7A0B\u5E8F\u5DF2\u4E0D\u5B58\u5728\u7684\u5B64\u513F\u9879\uFF08\u4FDD\u5B88\u5224\u5B9A\uFF09"),
  checkAppPaths: import_schemastery.default.boolean().default(true).description("\u68C0\u67E5\u65E0\u6548\u7684 App Paths\uFF08\u9ED8\u8BA4\u503C\u6307\u5411\u7684 exe \u5DF2\u4E0D\u5B58\u5728\uFF09"),
  backupDir: import_schemastery.default.string().default("").description("\u6CE8\u518C\u8868\u5907\u4EFD\u76EE\u5F55\uFF0C\u7559\u7A7A\u8868\u793A\u4F7F\u7528\u6570\u636E\u76EE\u5F55\u4E0B\u7684 backups \u6587\u4EF6\u5939")
});
function toPsRegistryPath(key) {
  return key.replace(/^HKLM\\/i, "HKLM:\\").replace(/^HKCU\\/i, "HKCU:\\");
}
function normalizeKeyPath(key) {
  return key.trim().replace(/[\\/]+$/, "").replace(/^HKLM\\/i, "HKEY_LOCAL_MACHINE\\").replace(/^HKCU\\/i, "HKEY_CURRENT_USER\\");
}
function isSupportedRegistryCleanupKey(input) {
  const key = normalizeKeyPath(input);
  if (!key || /[\\/]/.test(key.slice(key.lastIndexOf("\\") + 1))) return false;
  const roots = [...UNINSTALL_ROOTS, ...APP_PATH_ROOTS].map(normalizeKeyPath);
  return roots.some((root) => {
    const prefix = `${root}\\`;
    if (!key.toLowerCase().startsWith(prefix.toLowerCase())) return false;
    const child = key.slice(prefix.length);
    return !!child && !/[\\/]/.test(child) && child !== "." && child !== "..";
  });
}
function expandEnvVars(input, env) {
  return (input ?? "").replace(/%([^%]+)%/g, (_all, name2) => env.get(String(name2)) ?? "");
}
function cleanExeValue(raw, env) {
  let text = expandEnvVars(raw, env).trim();
  if (!text) return "";
  if (/^".*"$/.test(text) || /^'.*'$/.test(text)) text = text.slice(1, -1).trim();
  text = text.trim();
  if (!text || !/\.exe$/i.test(text) || !isAbsolutePath(text)) return "";
  try {
    return normalizePath(text);
  } catch {
    return "";
  }
}
function str(value) {
  return value === void 0 || value === null ? "" : String(value);
}
function buildProbeScript(uninstallRoots, appPathRoots) {
  const buildRootBlock = (root, collection) => {
    const psPath = toPsRegistryPath(root).replace(/'/g, "''");
    const rootLiteral = root.replace(/'/g, "''");
    const rows = collection === "uninstall" ? `$valueNames = @($child.GetValueNames())
      $uninstall += [pscustomobject]@{
        key = $key.Name + '\\' + $sub
        displayName = [string]$child.GetValue('DisplayName')
        uninstallString = [string]$child.GetValue('UninstallString')
        installLocation = [string]$child.GetValue('InstallLocation')
        valueCount = $valueNames.Count
        valueNames = ($valueNames -join '|')
      }` : `$appPaths += [pscustomobject]@{
        key = $key.Name + '\\' + $sub
        name = $sub
        exe = [string]$child.GetValue('')
      }`;
    return `
$rootStatus = 'scanned'
$rootReason = ''
try {
  $key = Get-Item -LiteralPath '${psPath}' -ErrorAction Stop
  if ($key) {
    foreach ($sub in $key.GetSubKeyNames()) {
      $child = $null
      try { $child = $key.OpenSubKey($sub) } catch { $rootStatus = 'incomplete'; $rootReason = $_.Exception.Message; continue }
      if ($child) {
        ${rows}
        $child.Close()
      } else {
        $rootStatus = 'incomplete'
        $rootReason = "\u65E0\u6CD5\u6253\u5F00\u6CE8\u518C\u8868\u5B50\u952E\uFF1A$sub"
      }
    }
  } else {
    $rootStatus = 'unsupported'
    $rootReason = '\u6CE8\u518C\u8868\u952E\u4E0D\u5B58\u5728'
  }
} catch {
  $rootReason = $_.Exception.Message
  if ($_.FullyQualifiedErrorId -match 'PathNotFound|ItemNotFound') { $rootStatus = 'unsupported' } else { $rootStatus = 'inaccessible' }
}
$coverage += [pscustomobject]@{ root = '${rootLiteral}'; status = $rootStatus; reason = $rootReason }`;
  };
  const uninstallBlocks = uninstallRoots.map((root) => buildRootBlock(root, "uninstall")).join("\n");
  const appPathBlocks = appPathRoots.map((root) => buildRootBlock(root, "appPaths")).join("\n");
  return [
    "$ErrorActionPreference = 'Stop'",
    "$uninstall = @()",
    "$appPaths = @()",
    "$coverage = @()",
    uninstallBlocks,
    appPathBlocks,
    "ConvertTo-Json -InputObject ([pscustomobject]@{ uninstall = @($uninstall); appPaths = @($appPaths); coverage = @($coverage) }) -Compress -Depth 4"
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
var MEANINGFUL_UNINSTALL_VALUES = /* @__PURE__ */ new Set([
  "displayname",
  "uninstallstring",
  "quietuninstallstring",
  "displayversion",
  "version",
  "publisher",
  "displayicon",
  "installlocation",
  "installdate",
  "installsource",
  "installfile",
  "helplink",
  "systemcomponent",
  "norepair",
  "nomodify",
  "noremove",
  "parentkeyname",
  "pfn",
  "windowsinstaller",
  "estimatedsize"
]);
function isJunkUninstall(valueNames, valueCount = valueNames.length) {
  if (valueCount === 0) return true;
  if (valueCount > 3) return false;
  return !valueNames.some((name2) => MEANINGFUL_UNINSTALL_VALUES.has(name2.toLowerCase()));
}
async function probeWithPowerShell(uninstallRoots, appPathRoots) {
  const result = await powershell(buildProbeScript(uninstallRoots, appPathRoots), { timeout: 6e4 });
  if (!result.ok) return void 0;
  const parsed2 = parseJsonResult(result.stdout);
  if (!parsed2 || typeof parsed2 !== "object") return void 0;
  const toArray = (value) => Array.isArray(value) ? value : value ? [value] : [];
  const coverage = toArray(parsed2.coverage).flatMap((item) => {
    const root = typeof item?.root === "string" ? item.root : "";
    const status = item?.status;
    if (!root || !["scanned", "inaccessible", "unsupported", "incomplete"].includes(status)) return [];
    return [{ root, status, ...typeof item?.reason === "string" && item.reason ? { reason: item.reason } : {} }];
  });
  return { uninstall: toArray(parsed2.uninstall), appPaths: toArray(parsed2.appPaths), coverage };
}
function buildJunkUninstall(raw) {
  const junk = [];
  for (const item of raw) {
    const key = normalizeKeyPath(str(item?.key));
    if (!key) continue;
    const names = str(item?.valueNames) ? str(item.valueNames).split("|").filter(Boolean) : [
      str(item?.displayName).trim() ? "DisplayName" : "",
      str(item?.uninstallString).trim() ? "UninstallString" : ""
    ].filter(Boolean);
    const valueCount = Number(item?.valueCount);
    const count = Number.isFinite(valueCount) ? valueCount : names.length;
    if (!isJunkUninstall(names, count)) continue;
    junk.push({ key, valueCount: count });
  }
  return junk;
}
function buildOrphanCandidates(raw, junk) {
  const junkKeys = new Set(junk.map((item) => item.key.toLowerCase()));
  const candidates = [];
  for (const item of raw) {
    const key = normalizeKeyPath(str(item?.key));
    if (!key || junkKeys.has(key.toLowerCase())) continue;
    const displayName = str(item?.displayName).trim();
    if (!displayName) continue;
    candidates.push({
      key,
      displayName,
      installLocation: str(item?.installLocation),
      uninstallString: str(item?.uninstallString)
    });
  }
  return candidates;
}
async function registryPathExists(target) {
  try {
    await fs3.lstat(toLongPath(target));
    return true;
  } catch (error) {
    const code = error.code;
    return code !== "ENOENT" && code !== "ENOTDIR";
  }
}
function buildAppPathCandidates(raw, env) {
  const candidates = [];
  for (const item of raw) {
    const key = normalizeKeyPath(str(item?.key));
    if (!key) continue;
    const exe = cleanExeValue(str(item?.exe), env);
    if (!exe) continue;
    candidates.push({ key, name: str(item?.name).trim() || basename(key), exe });
  }
  return candidates;
}
async function collectUninstallViaReg(roots) {
  const junk = [];
  const candidates = [];
  let scanned = 0;
  let untrusted = 0;
  for (const root of roots) {
    const subKeys = parseRegSubKeys(await regQuery(root));
    scanned += subKeys.length;
    const found = await mapLimit(subKeys, 6, async (key) => {
      const output = await regQuery(key);
      if (!output) return void 0;
      const values = parseRegValues(output).filter((value) => !DEFAULT_VALUE_NAME.test(value.name));
      const names = values.map((value) => value.name);
      const normalizedKey = normalizeKeyPath(key);
      if (isJunkUninstall(names, names.length)) {
        return { junk: { key: normalizedKey, valueCount: names.length } };
      }
      const lookup = new Map(values.map((value) => [value.name.toLowerCase(), value.value]));
      const candidate = {
        key: normalizedKey,
        displayName: lookup.get("displayname") ?? "",
        installLocation: lookup.get("installlocation") ?? "",
        uninstallString: lookup.get("uninstallstring") ?? ""
      };
      if (!candidate.displayName?.trim()) return void 0;
      const trusted = isReliablyEncodedField(candidate.displayName ?? "") && isReliablyEncodedField(candidate.installLocation ?? "") && isReliablyEncodedField(candidate.uninstallString ?? "");
      if (!trusted) return { untrusted: true };
      return { candidate };
    });
    for (const item of found) {
      if (!item) continue;
      if (item.junk) junk.push(item.junk);
      if (item.candidate) candidates.push(item.candidate);
      if (item.untrusted) untrusted++;
    }
  }
  return { junk, candidates, scanned, untrusted };
}
async function collectAppPathsViaReg(roots, env) {
  const candidates = [];
  let scanned = 0;
  for (const root of roots) {
    const subKeys = parseRegSubKeys(await regQuery(root));
    scanned += subKeys.length;
    const found = await mapLimit(subKeys, 6, async (key) => {
      const output = await regQuery(key);
      if (!output) return void 0;
      const values = parseRegValues(output);
      const defaultValue = values.find((value) => DEFAULT_VALUE_NAME.test(value.name));
      if (!defaultValue) return void 0;
      const exe = cleanExeValue(defaultValue.value, env);
      if (!exe) return void 0;
      return { key: normalizeKeyPath(key), name: basename(key), exe };
    });
    for (const item of found) if (item) candidates.push(item);
  }
  return { candidates, scanned };
}
async function probeRegistryProblems(env, options = {}) {
  const includeHklm = options.includeHklm ?? env.elevated;
  const checkUninstall = options.checkUninstall !== false;
  const checkAppPaths = options.checkAppPaths !== false;
  const warnings = [];
  if (!checkUninstall && !checkAppPaths) {
    return {
      junkUninstall: [],
      orphanUninstall: [],
      brokenAppPaths: [],
      checkedUninstall: 0,
      checkedAppPaths: 0,
      checkedOrphanPaths: 0,
      skippedOrphanFields: 0,
      rootCoverage: [],
      warnings
    };
  }
  const pick = (roots) => roots.filter((root) => includeHklm || !/^HKLM\\/i.test(root));
  const uninstallRoots = checkUninstall ? pick(UNINSTALL_ROOTS) : [];
  const appPathRoots = checkAppPaths ? pick(APP_PATH_ROOTS) : [];
  let junkUninstall = [];
  let orphanCandidates = [];
  let appPathCandidates = [];
  let checkedUninstall = 0;
  let checkedAppPaths = 0;
  let rootCoverage = [];
  const viaPowerShell = await probeWithPowerShell(uninstallRoots, appPathRoots).catch((error) => {
    warnings.push(`PowerShell \u8BFB\u53D6\u6CE8\u518C\u8868\u5931\u8D25\uFF1A${errorMessage(error)}`);
    return void 0;
  });
  if (viaPowerShell) {
    junkUninstall = buildJunkUninstall(viaPowerShell.uninstall);
    orphanCandidates = buildOrphanCandidates(viaPowerShell.uninstall, junkUninstall);
    appPathCandidates = buildAppPathCandidates(viaPowerShell.appPaths, env);
    checkedUninstall = viaPowerShell.uninstall.length;
    checkedAppPaths = viaPowerShell.appPaths.length;
    rootCoverage = viaPowerShell.coverage;
    if (rootCoverage.length !== uninstallRoots.length + appPathRoots.length) {
      warnings.push("PowerShell \u6CE8\u518C\u8868\u8986\u76D6\u8BC1\u660E\u6570\u91CF\u4E0E\u8BF7\u6C42\u6839\u76EE\u5F55\u6570\u91CF\u4E0D\u4E00\u81F4");
      for (const root of [...uninstallRoots, ...appPathRoots]) {
        if (!rootCoverage.some((item) => item.root.toLowerCase() === root.toLowerCase())) rootCoverage.push({ root, status: "incomplete", reason: "\u672A\u53D6\u5F97\u8BE5\u6CE8\u518C\u8868\u6839\u7684\u679A\u4E3E\u72B6\u6001" });
      }
    }
  } else {
    warnings.push("PowerShell \u4E0D\u53EF\u7528\uFF0C\u5DF2\u56DE\u9000\u5230 reg.exe\uFF08\u8BE5\u56DE\u9000\u8DEF\u5F84\u6682\u4E0D\u80FD\u63D0\u4F9B\u9010\u6839\u8986\u76D6\u8BC1\u636E\uFF09");
    rootCoverage = [...uninstallRoots, ...appPathRoots].map((root) => ({ root, status: "incomplete", reason: "reg.exe \u56DE\u9000\u5C1A\u672A\u63D0\u4F9B\u53EF\u9A8C\u8BC1\u7684\u9010\u6839\u679A\u4E3E\u8BC1\u636E" }));
    if (uninstallRoots.length) {
      const result = await collectUninstallViaReg(uninstallRoots);
      junkUninstall = result.junk;
      orphanCandidates = result.candidates;
      checkedUninstall = result.scanned;
      if (result.untrusted > 0) {
        warnings.push(
          `reg.exe \u56DE\u9000\u8F93\u51FA\u6309 UTF-8 \u89E3\u7801\uFF0C${result.untrusted} \u6761\u542B\u975E ASCII \u5B57\u6BB5\u7684\u5378\u8F7D\u9879\u7F16\u7801\u4E0D\u53EF\u9760\uFF0C\u5DF2\u8DF3\u8FC7\u5B64\u513F\u5224\u5B9A\uFF08\u907F\u514D\u4E71\u7801\u8DEF\u5F84\u88AB\u8BEF\u5224\u4E3A\u4E0D\u5B58\u5728\uFF09`
        );
      }
    }
    if (appPathRoots.length) {
      const result = await collectAppPathsViaReg(appPathRoots, env);
      appPathCandidates = result.candidates;
      checkedAppPaths = result.scanned;
    }
  }
  let orphanUninstall = [];
  let checkedOrphanPaths = 0;
  let skippedOrphanFields = 0;
  if (checkUninstall && orphanCandidates.length > 0) {
    const detection = await detectOrphanUninstall(orphanCandidates, {
      exists: registryPathExists,
      env: (name2) => env.get(name2),
      knownDrives: env.drives
    });
    orphanUninstall = detection.orphans;
    checkedOrphanPaths = detection.checkedPaths;
    skippedOrphanFields = detection.skipped.length;
  }
  const checked = await mapLimit(appPathCandidates, 8, async (candidate) => {
    try {
      return await exists(candidate.exe) ? void 0 : candidate;
    } catch {
      return void 0;
    }
  });
  return {
    junkUninstall,
    orphanUninstall,
    brokenAppPaths: checked.filter((item) => !!item),
    checkedUninstall,
    checkedAppPaths,
    checkedOrphanPaths,
    skippedOrphanFields,
    rootCoverage,
    warnings
  };
}
function resolveBackupDir(env, configured) {
  const custom = (configured ?? "").trim();
  return custom ? path.resolve(custom) : path.join(env.dataDir, "backups");
}
var index_default = defineCleanerPlugin({
  name: "registry",
  version: "1.1.0",
  description: "\u6E05\u7406\u65E0\u6548/\u5B64\u513F\u5378\u8F7D\u9879\u4E0E\u5931\u6548\u7684 App Paths\uFF08\u5220\u9664\u524D\u81EA\u52A8\u5BFC\u51FA .reg \u5907\u4EFD\uFF09",
  tasks: ["registry"],
  inject: ["cleaner", "system"],
  Config,
  setup(ctx, config) {
    const env = ctx.system.env;
    const checkUninstall = () => config?.checkUninstall !== false;
    const checkAppPaths = () => config?.checkAppPaths !== false;
    ctx.effect(
      () => ctx.cleaner.define({
        id: "registry",
        name: "\u6CE8\u518C\u8868\u95EE\u9898",
        description: "\u6E05\u7406\u65E0\u6548/\u5B64\u513F\u5378\u8F7D\u9879\u4E0E\u5931\u6548\u7684 App Paths\uFF0C\u5220\u9664\u524D\u81EA\u52A8\u5BFC\u51FA .reg \u5907\u4EFD",
        category: "system",
        risk: "risky",
        icon: "registry",
        defaultSelected: false,
        requiresAdmin: true,
        estimatedMs: 5e3,
        targets: [...UNINSTALL_ROOTS, ...APP_PATH_ROOTS],
        tips: [
          "\u6240\u6709\u5220\u9664\u64CD\u4F5C\u524D\u90FD\u4F1A\u5BFC\u51FA .reg \u5907\u4EFD\u5230\u6570\u636E\u76EE\u5F55 backups \u6587\u4EF6\u5939",
          "\u5B64\u513F\u5378\u8F7D\u9879\u6307 DisplayName \u5B58\u5728\u3001\u4F46\u5B89\u88C5\u76EE\u5F55\u6216\u5378\u8F7D\u7A0B\u5E8F exe \u5DF2\u4E0D\u5B58\u5728\u7684\u5378\u8F7D\u767B\u8BB0\uFF08\u9ED8\u8BA4\u4E0D\u52FE\u9009\uFF09",
          "\u975E\u7BA1\u7406\u5458\u6743\u9650\u4E0B\u53EA\u80FD\u5904\u7406 HKCU \u4E0B\u7684\u9879"
        ],
        async scan(scan) {
          scan.throwIfAborted();
          const elevated = scan.env.elevated;
          if (!elevated && (checkUninstall() || checkAppPaths())) {
            scan.addError({
              path: "HKEY_LOCAL_MACHINE",
              message: "\u5F53\u524D\u4E0D\u662F\u7BA1\u7406\u5458\u6743\u9650\uFF0C\u5DF2\u8DF3\u8FC7 HKEY_LOCAL_MACHINE \u4E0B\u7684\u6CE8\u518C\u8868\u68C0\u67E5\uFF08\u4EC5\u68C0\u67E5 HKEY_CURRENT_USER\uFF09"
            });
          }
          const probe = await probeRegistryProblems(scan.env, {
            includeHklm: elevated,
            checkUninstall: checkUninstall(),
            checkAppPaths: checkAppPaths()
          });
          const allUninstallRoots = [...UNINSTALL_ROOTS];
          const allAppPathRoots = [...APP_PATH_ROOTS];
          if (!checkUninstall()) for (const root of allUninstallRoots) scan.reportRoot(root, "excluded", "\u914D\u7F6E\u5DF2\u5173\u95ED\u5378\u8F7D\u9879\u68C0\u67E5");
          if (!checkAppPaths()) for (const root of allAppPathRoots) scan.reportRoot(root, "excluded", "\u914D\u7F6E\u5DF2\u5173\u95ED App Paths \u68C0\u67E5");
          for (const root of probe.rootCoverage) {
            scan.reportRoot(root.root, root.status, root.reason);
            if (root.status === "inaccessible" || root.status === "incomplete") scan.markIncomplete(`\u6CE8\u518C\u8868\u6839\u679A\u4E3E\u4E0D\u5B8C\u6574\uFF1A${root.reason ?? root.root}`, root.root);
          }
          if (!elevated) {
            const privilegeLimitedRoots = [
              ...checkUninstall() ? allUninstallRoots : [],
              ...checkAppPaths() ? allAppPathRoots : []
            ].filter((item) => /^HKLM\\/i.test(item));
            for (const root of privilegeLimitedRoots) {
              scan.reportRoot(root, "inaccessible", "\u5F53\u524D\u975E\u7BA1\u7406\u5458\uFF0C\u4EC5\u68C0\u67E5 HKCU\uFF1BHKLM \u8303\u56F4\u672A\u8986\u76D6");
              scan.markIncomplete("\u5F53\u524D\u975E\u7BA1\u7406\u5458\uFF0CHKLM \u6CE8\u518C\u8868\u8303\u56F4\u672A\u626B\u63CF", root);
            }
          }
          for (const warning of probe.warnings) {
            scan.logger.warn(warning);
            scan.markIncomplete(`\u6CE8\u518C\u8868\u63A2\u6D4B\u8B66\u544A\uFF1A${warning}`);
          }
          scan.logger.info(
            `\u6CE8\u518C\u8868\u68C0\u67E5\u5B8C\u6210\uFF1A${probe.checkedUninstall} \u4E2A\u5378\u8F7D\u9879\uFF08\u65E0\u6548 ${probe.junkUninstall.length} \u4E2A\u3001\u5B64\u513F ${probe.orphanUninstall.length} \u4E2A\uFF0C\u5B64\u513F\u5019\u9009\u5B9E\u9645\u9A8C\u8BC1\u8DEF\u5F84 ${probe.checkedOrphanPaths} \u6761 / \u8DF3\u8FC7 ${probe.skippedOrphanFields} \u6761\uFF09\u3001${probe.checkedAppPaths} \u4E2A App Paths\uFF08\u5931\u6548 ${probe.brokenAppPaths.length} \u4E2A\uFF09\uFF0C\u8303\u56F4\uFF1A${elevated ? "HKLM + HKCU" : "HKCU"}`
          );
          if (checkUninstall()) {
            for (const junk of probe.junkUninstall) {
              scan.throwIfAborted();
              const name2 = basename(junk.key) || junk.key;
              scan.emit({
                path: junk.key,
                title: name2,
                kind: "registry",
                size: 0,
                risk: "risky",
                defaultSelected: false,
                note: junk.valueCount === 0 ? "\u5378\u8F7D\u9879\u662F\u7A7A\u952E\uFF1A\u6CA1\u6709\u4EFB\u4F55\u6CE8\u518C\u8868\u503C\uFF0C\u786E\u5C5E\u5378\u8F7D\u6B8B\u7559" : "\u5378\u8F7D\u9879\u6CA1\u6709\u4EFB\u4F55\u6709\u6548\u6807\u8BC6\u5B57\u6BB5\uFF08DisplayName / UninstallString / DisplayVersion \u7B49\uFF09",
                meta: { kind: "uninstall", detail: `\u65E0\u6548\u5378\u8F7D\u9879\uFF1A${name2}\uFF08\u503C\u6570\u91CF ${junk.valueCount}\uFF09` }
              });
            }
          }
          if (checkUninstall()) {
            for (const orphan of probe.orphanUninstall) {
              scan.throwIfAborted();
              const detail = orphan.failures.map((failure) => describeOrphanFailure(failure)).join("\uFF1B");
              scan.emit({
                path: orphan.key,
                title: orphan.displayName || basename(orphan.key) || orphan.key,
                kind: "registry",
                size: 0,
                risk: "caution",
                defaultSelected: false,
                note: `\u5B64\u513F\u5378\u8F7D\u767B\u8BB0\uFF1A${detail}\uFF08\u6E05\u7406\u524D\u4F1A\u5148\u5BFC\u51FA .reg \u5907\u4EFD\uFF09`,
                meta: { kind: "uninstall-orphan", reason: orphan.reason, detail: `\u5B64\u513F\u5378\u8F7D\u9879\uFF1A${detail}` }
              });
            }
          }
          if (checkAppPaths()) {
            for (const broken of probe.brokenAppPaths) {
              scan.throwIfAborted();
              scan.emit({
                path: broken.key,
                title: broken.name || basename(broken.key),
                kind: "registry",
                size: 0,
                risk: "risky",
                defaultSelected: false,
                note: `\u9ED8\u8BA4\u503C\u6307\u5411\u7684\u7A0B\u5E8F\u5DF2\u4E0D\u5B58\u5728\uFF1A${broken.exe}`,
                meta: { kind: "app-path", detail: `App Paths \u9ED8\u8BA4\u503C\u6307\u5411\u7684 exe \u4E0D\u5B58\u5728\uFF1A${broken.exe}` }
              });
            }
          }
        },
        async clean(items, cleanCtx) {
          const results = [];
          const backupDir = resolveBackupDir(cleanCtx.env, config?.backupDir);
          const stamp = Date.now();
          let index = 0;
          const fresh = await probeRegistryProblems(cleanCtx.env, {
            includeHklm: cleanCtx.env.elevated,
            checkUninstall: true,
            checkAppPaths: true
          });
          const freshCandidates = /* @__PURE__ */ new Map();
          for (const candidate of fresh.junkUninstall) freshCandidates.set(normalizeKeyPath(candidate.key).toLowerCase(), "uninstall");
          for (const candidate of fresh.orphanUninstall) freshCandidates.set(normalizeKeyPath(candidate.key).toLowerCase(), "uninstall-orphan");
          for (const candidate of fresh.brokenAppPaths) freshCandidates.set(normalizeKeyPath(candidate.key).toLowerCase(), "app-path");
          for (const item of items) {
            if (cleanCtx.signal.aborted) break;
            if (item.kind !== "registry") {
              results.push({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: "\u4EC5\u652F\u6301\u6CE8\u518C\u8868\u9879\u6E05\u7406" });
              continue;
            }
            if (!isSupportedRegistryCleanupKey(item.path)) {
              results.push({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: "\u76EE\u6807\u4E0D\u5728\u5141\u8BB8\u6E05\u7406\u7684\u6CE8\u518C\u8868\u6839\u76EE\u5F55\u76F4\u63A5\u5B50\u9879\u8303\u56F4\u5185\uFF0C\u5DF2\u62D2\u7EDD" });
              continue;
            }
            const expectedKind = typeof item.meta?.kind === "string" ? item.meta.kind : "";
            const currentKind = freshCandidates.get(normalizeKeyPath(item.path).toLowerCase());
            if (!currentKind || currentKind !== expectedKind) {
              results.push({ itemId: item.id, path: item.path, ok: false, bytes: 0, error: "\u6CE8\u518C\u8868\u9879\u5DF2\u53D8\u5316\u6216\u4E0D\u518D\u7B26\u5408\u539F\u626B\u63CF\u5206\u7C7B\uFF0C\u5DF2\u8DF3\u8FC7\uFF1B\u8BF7\u91CD\u65B0\u626B\u63CF\u786E\u8BA4" });
              continue;
            }
            if (cleanCtx.dryRun) {
              results.push({ itemId: item.id, path: item.path, ok: true, bytes: 0 });
              continue;
            }
            index++;
            const file = path.join(backupDir, `registry-${stamp}-${index}.reg`);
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
              if (await regDeleteKey(item.path)) {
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

// packages/plugins/registry/src/worker-entry.ts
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
