var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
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

// node_modules/ajv/dist/compile/codegen/code.js
var require_code = __commonJS({
  "node_modules/ajv/dist/compile/codegen/code.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.regexpCode = exports.getEsmExportName = exports.getProperty = exports.safeStringify = exports.stringify = exports.strConcat = exports.addCodeArg = exports.str = exports._ = exports.nil = exports._Code = exports.Name = exports.IDENTIFIER = exports._CodeOrName = void 0;
    var _CodeOrName = class {
    };
    exports._CodeOrName = _CodeOrName;
    exports.IDENTIFIER = /^[a-z$_][a-z$_0-9]*$/i;
    var Name = class extends _CodeOrName {
      constructor(s) {
        super();
        if (!exports.IDENTIFIER.test(s))
          throw new Error("CodeGen: name must be a valid identifier");
        this.str = s;
      }
      toString() {
        return this.str;
      }
      emptyStr() {
        return false;
      }
      get names() {
        return { [this.str]: 1 };
      }
    };
    exports.Name = Name;
    var _Code = class extends _CodeOrName {
      constructor(code) {
        super();
        this._items = typeof code === "string" ? [code] : code;
      }
      toString() {
        return this.str;
      }
      emptyStr() {
        if (this._items.length > 1)
          return false;
        const item = this._items[0];
        return item === "" || item === '""';
      }
      get str() {
        var _a;
        return (_a = this._str) !== null && _a !== void 0 ? _a : this._str = this._items.reduce((s, c) => `${s}${c}`, "");
      }
      get names() {
        var _a;
        return (_a = this._names) !== null && _a !== void 0 ? _a : this._names = this._items.reduce((names, c) => {
          if (c instanceof Name)
            names[c.str] = (names[c.str] || 0) + 1;
          return names;
        }, {});
      }
    };
    exports._Code = _Code;
    exports.nil = new _Code("");
    function _(strs, ...args) {
      const code = [strs[0]];
      let i = 0;
      while (i < args.length) {
        addCodeArg(code, args[i]);
        code.push(strs[++i]);
      }
      return new _Code(code);
    }
    exports._ = _;
    var plus = new _Code("+");
    function str(strs, ...args) {
      const expr = [safeStringify(strs[0])];
      let i = 0;
      while (i < args.length) {
        expr.push(plus);
        addCodeArg(expr, args[i]);
        expr.push(plus, safeStringify(strs[++i]));
      }
      optimize(expr);
      return new _Code(expr);
    }
    exports.str = str;
    function addCodeArg(code, arg) {
      if (arg instanceof _Code)
        code.push(...arg._items);
      else if (arg instanceof Name)
        code.push(arg);
      else
        code.push(interpolate(arg));
    }
    exports.addCodeArg = addCodeArg;
    function optimize(expr) {
      let i = 1;
      while (i < expr.length - 1) {
        if (expr[i] === plus) {
          const res = mergeExprItems(expr[i - 1], expr[i + 1]);
          if (res !== void 0) {
            expr.splice(i - 1, 3, res);
            continue;
          }
          expr[i++] = "+";
        }
        i++;
      }
    }
    function mergeExprItems(a, b) {
      if (b === '""')
        return a;
      if (a === '""')
        return b;
      if (typeof a == "string") {
        if (b instanceof Name || a[a.length - 1] !== '"')
          return;
        if (typeof b != "string")
          return `${a.slice(0, -1)}${b}"`;
        if (b[0] === '"')
          return a.slice(0, -1) + b.slice(1);
        return;
      }
      if (typeof b == "string" && b[0] === '"' && !(a instanceof Name))
        return `"${a}${b.slice(1)}`;
      return;
    }
    function strConcat(c1, c2) {
      return c2.emptyStr() ? c1 : c1.emptyStr() ? c2 : str`${c1}${c2}`;
    }
    exports.strConcat = strConcat;
    function interpolate(x) {
      return typeof x == "number" || typeof x == "boolean" || x === null ? x : safeStringify(Array.isArray(x) ? x.join(",") : x);
    }
    function stringify(x) {
      return new _Code(safeStringify(x));
    }
    exports.stringify = stringify;
    function safeStringify(x) {
      return JSON.stringify(x).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    }
    exports.safeStringify = safeStringify;
    function getProperty(key) {
      return typeof key == "string" && exports.IDENTIFIER.test(key) ? new _Code(`.${key}`) : _`[${key}]`;
    }
    exports.getProperty = getProperty;
    function getEsmExportName(key) {
      if (typeof key == "string" && exports.IDENTIFIER.test(key)) {
        return new _Code(`${key}`);
      }
      throw new Error(`CodeGen: invalid export name: ${key}, use explicit $id name mapping`);
    }
    exports.getEsmExportName = getEsmExportName;
    function regexpCode(rx) {
      return new _Code(rx.toString());
    }
    exports.regexpCode = regexpCode;
  }
});

// node_modules/ajv/dist/compile/codegen/scope.js
var require_scope = __commonJS({
  "node_modules/ajv/dist/compile/codegen/scope.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.ValueScope = exports.ValueScopeName = exports.Scope = exports.varKinds = exports.UsedValueState = void 0;
    var code_1 = require_code();
    var ValueError = class extends Error {
      constructor(name) {
        super(`CodeGen: "code" for ${name} not defined`);
        this.value = name.value;
      }
    };
    var UsedValueState;
    (function(UsedValueState2) {
      UsedValueState2[UsedValueState2["Started"] = 0] = "Started";
      UsedValueState2[UsedValueState2["Completed"] = 1] = "Completed";
    })(UsedValueState || (exports.UsedValueState = UsedValueState = {}));
    exports.varKinds = {
      const: new code_1.Name("const"),
      let: new code_1.Name("let"),
      var: new code_1.Name("var")
    };
    var Scope = class {
      constructor({ prefixes, parent } = {}) {
        this._names = {};
        this._prefixes = prefixes;
        this._parent = parent;
      }
      toName(nameOrPrefix) {
        return nameOrPrefix instanceof code_1.Name ? nameOrPrefix : this.name(nameOrPrefix);
      }
      name(prefix) {
        return new code_1.Name(this._newName(prefix));
      }
      _newName(prefix) {
        const ng = this._names[prefix] || this._nameGroup(prefix);
        return `${prefix}${ng.index++}`;
      }
      _nameGroup(prefix) {
        var _a, _b;
        if (((_b = (_a = this._parent) === null || _a === void 0 ? void 0 : _a._prefixes) === null || _b === void 0 ? void 0 : _b.has(prefix)) || this._prefixes && !this._prefixes.has(prefix)) {
          throw new Error(`CodeGen: prefix "${prefix}" is not allowed in this scope`);
        }
        return this._names[prefix] = { prefix, index: 0 };
      }
    };
    exports.Scope = Scope;
    var ValueScopeName = class extends code_1.Name {
      constructor(prefix, nameStr) {
        super(nameStr);
        this.prefix = prefix;
      }
      setValue(value, { property, itemIndex }) {
        this.value = value;
        this.scopePath = (0, code_1._)`.${new code_1.Name(property)}[${itemIndex}]`;
      }
    };
    exports.ValueScopeName = ValueScopeName;
    var line = (0, code_1._)`\n`;
    var ValueScope = class extends Scope {
      constructor(opts) {
        super(opts);
        this._values = {};
        this._scope = opts.scope;
        this.opts = { ...opts, _n: opts.lines ? line : code_1.nil };
      }
      get() {
        return this._scope;
      }
      name(prefix) {
        return new ValueScopeName(prefix, this._newName(prefix));
      }
      value(nameOrPrefix, value) {
        var _a;
        if (value.ref === void 0)
          throw new Error("CodeGen: ref must be passed in value");
        const name = this.toName(nameOrPrefix);
        const { prefix } = name;
        const valueKey = (_a = value.key) !== null && _a !== void 0 ? _a : value.ref;
        let vs = this._values[prefix];
        if (vs) {
          const _name = vs.get(valueKey);
          if (_name)
            return _name;
        } else {
          vs = this._values[prefix] = /* @__PURE__ */ new Map();
        }
        vs.set(valueKey, name);
        const s = this._scope[prefix] || (this._scope[prefix] = []);
        const itemIndex = s.length;
        s[itemIndex] = value.ref;
        name.setValue(value, { property: prefix, itemIndex });
        return name;
      }
      getValue(prefix, keyOrRef) {
        const vs = this._values[prefix];
        if (!vs)
          return;
        return vs.get(keyOrRef);
      }
      scopeRefs(scopeName, values = this._values) {
        return this._reduceValues(values, (name) => {
          if (name.scopePath === void 0)
            throw new Error(`CodeGen: name "${name}" has no value`);
          return (0, code_1._)`${scopeName}${name.scopePath}`;
        });
      }
      scopeCode(values = this._values, usedValues, getCode) {
        return this._reduceValues(values, (name) => {
          if (name.value === void 0)
            throw new Error(`CodeGen: name "${name}" has no value`);
          return name.value.code;
        }, usedValues, getCode);
      }
      _reduceValues(values, valueCode, usedValues = {}, getCode) {
        let code = code_1.nil;
        for (const prefix in values) {
          const vs = values[prefix];
          if (!vs)
            continue;
          const nameSet = usedValues[prefix] = usedValues[prefix] || /* @__PURE__ */ new Map();
          vs.forEach((name) => {
            if (nameSet.has(name))
              return;
            nameSet.set(name, UsedValueState.Started);
            let c = valueCode(name);
            if (c) {
              const def = this.opts.es5 ? exports.varKinds.var : exports.varKinds.const;
              code = (0, code_1._)`${code}${def} ${name} = ${c};${this.opts._n}`;
            } else if (c = getCode === null || getCode === void 0 ? void 0 : getCode(name)) {
              code = (0, code_1._)`${code}${c}${this.opts._n}`;
            } else {
              throw new ValueError(name);
            }
            nameSet.set(name, UsedValueState.Completed);
          });
        }
        return code;
      }
    };
    exports.ValueScope = ValueScope;
  }
});

// node_modules/ajv/dist/compile/codegen/index.js
var require_codegen = __commonJS({
  "node_modules/ajv/dist/compile/codegen/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.or = exports.and = exports.not = exports.CodeGen = exports.operators = exports.varKinds = exports.ValueScopeName = exports.ValueScope = exports.Scope = exports.Name = exports.regexpCode = exports.stringify = exports.getProperty = exports.nil = exports.strConcat = exports.str = exports._ = void 0;
    var code_1 = require_code();
    var scope_1 = require_scope();
    var code_2 = require_code();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return code_2._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return code_2.str;
    } });
    Object.defineProperty(exports, "strConcat", { enumerable: true, get: function() {
      return code_2.strConcat;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return code_2.nil;
    } });
    Object.defineProperty(exports, "getProperty", { enumerable: true, get: function() {
      return code_2.getProperty;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return code_2.stringify;
    } });
    Object.defineProperty(exports, "regexpCode", { enumerable: true, get: function() {
      return code_2.regexpCode;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return code_2.Name;
    } });
    var scope_2 = require_scope();
    Object.defineProperty(exports, "Scope", { enumerable: true, get: function() {
      return scope_2.Scope;
    } });
    Object.defineProperty(exports, "ValueScope", { enumerable: true, get: function() {
      return scope_2.ValueScope;
    } });
    Object.defineProperty(exports, "ValueScopeName", { enumerable: true, get: function() {
      return scope_2.ValueScopeName;
    } });
    Object.defineProperty(exports, "varKinds", { enumerable: true, get: function() {
      return scope_2.varKinds;
    } });
    exports.operators = {
      GT: new code_1._Code(">"),
      GTE: new code_1._Code(">="),
      LT: new code_1._Code("<"),
      LTE: new code_1._Code("<="),
      EQ: new code_1._Code("==="),
      NEQ: new code_1._Code("!=="),
      NOT: new code_1._Code("!"),
      OR: new code_1._Code("||"),
      AND: new code_1._Code("&&"),
      ADD: new code_1._Code("+")
    };
    var Node = class {
      optimizeNodes() {
        return this;
      }
      optimizeNames(_names, _constants) {
        return this;
      }
    };
    var Def = class extends Node {
      constructor(varKind, name, rhs) {
        super();
        this.varKind = varKind;
        this.name = name;
        this.rhs = rhs;
      }
      render({ es5, _n }) {
        const varKind = es5 ? scope_1.varKinds.var : this.varKind;
        const rhs = this.rhs === void 0 ? "" : ` = ${this.rhs}`;
        return `${varKind} ${this.name}${rhs};` + _n;
      }
      optimizeNames(names, constants) {
        if (!names[this.name.str])
          return;
        if (this.rhs)
          this.rhs = optimizeExpr(this.rhs, names, constants);
        return this;
      }
      get names() {
        return this.rhs instanceof code_1._CodeOrName ? this.rhs.names : {};
      }
    };
    var Assign = class extends Node {
      constructor(lhs, rhs, sideEffects) {
        super();
        this.lhs = lhs;
        this.rhs = rhs;
        this.sideEffects = sideEffects;
      }
      render({ _n }) {
        return `${this.lhs} = ${this.rhs};` + _n;
      }
      optimizeNames(names, constants) {
        if (this.lhs instanceof code_1.Name && !names[this.lhs.str] && !this.sideEffects)
          return;
        this.rhs = optimizeExpr(this.rhs, names, constants);
        return this;
      }
      get names() {
        const names = this.lhs instanceof code_1.Name ? {} : { ...this.lhs.names };
        return addExprNames(names, this.rhs);
      }
    };
    var AssignOp = class extends Assign {
      constructor(lhs, op, rhs, sideEffects) {
        super(lhs, rhs, sideEffects);
        this.op = op;
      }
      render({ _n }) {
        return `${this.lhs} ${this.op}= ${this.rhs};` + _n;
      }
    };
    var Label = class extends Node {
      constructor(label) {
        super();
        this.label = label;
        this.names = {};
      }
      render({ _n }) {
        return `${this.label}:` + _n;
      }
    };
    var Break = class extends Node {
      constructor(label) {
        super();
        this.label = label;
        this.names = {};
      }
      render({ _n }) {
        const label = this.label ? ` ${this.label}` : "";
        return `break${label};` + _n;
      }
    };
    var Throw = class extends Node {
      constructor(error2) {
        super();
        this.error = error2;
      }
      render({ _n }) {
        return `throw ${this.error};` + _n;
      }
      get names() {
        return this.error.names;
      }
    };
    var AnyCode = class extends Node {
      constructor(code) {
        super();
        this.code = code;
      }
      render({ _n }) {
        return `${this.code};` + _n;
      }
      optimizeNodes() {
        return `${this.code}` ? this : void 0;
      }
      optimizeNames(names, constants) {
        this.code = optimizeExpr(this.code, names, constants);
        return this;
      }
      get names() {
        return this.code instanceof code_1._CodeOrName ? this.code.names : {};
      }
    };
    var ParentNode = class extends Node {
      constructor(nodes = []) {
        super();
        this.nodes = nodes;
      }
      render(opts) {
        return this.nodes.reduce((code, n) => code + n.render(opts), "");
      }
      optimizeNodes() {
        const { nodes } = this;
        let i = nodes.length;
        while (i--) {
          const n = nodes[i].optimizeNodes();
          if (Array.isArray(n))
            nodes.splice(i, 1, ...n);
          else if (n)
            nodes[i] = n;
          else
            nodes.splice(i, 1);
        }
        return nodes.length > 0 ? this : void 0;
      }
      optimizeNames(names, constants) {
        const { nodes } = this;
        let i = nodes.length;
        while (i--) {
          const n = nodes[i];
          if (n.optimizeNames(names, constants))
            continue;
          subtractNames(names, n.names);
          nodes.splice(i, 1);
        }
        return nodes.length > 0 ? this : void 0;
      }
      get names() {
        return this.nodes.reduce((names, n) => addNames(names, n.names), {});
      }
    };
    var BlockNode = class extends ParentNode {
      render(opts) {
        return "{" + opts._n + super.render(opts) + "}" + opts._n;
      }
    };
    var Root = class extends ParentNode {
    };
    var Else = class extends BlockNode {
    };
    Else.kind = "else";
    var If = class _If extends BlockNode {
      constructor(condition, nodes) {
        super(nodes);
        this.condition = condition;
      }
      render(opts) {
        let code = `if(${this.condition})` + super.render(opts);
        if (this.else)
          code += "else " + this.else.render(opts);
        return code;
      }
      optimizeNodes() {
        super.optimizeNodes();
        const cond = this.condition;
        if (cond === true)
          return this.nodes;
        let e = this.else;
        if (e) {
          const ns = e.optimizeNodes();
          e = this.else = Array.isArray(ns) ? new Else(ns) : ns;
        }
        if (e) {
          if (cond === false)
            return e instanceof _If ? e : e.nodes;
          if (this.nodes.length)
            return this;
          return new _If(not(cond), e instanceof _If ? [e] : e.nodes);
        }
        if (cond === false || !this.nodes.length)
          return void 0;
        return this;
      }
      optimizeNames(names, constants) {
        var _a;
        this.else = (_a = this.else) === null || _a === void 0 ? void 0 : _a.optimizeNames(names, constants);
        if (!(super.optimizeNames(names, constants) || this.else))
          return;
        this.condition = optimizeExpr(this.condition, names, constants);
        return this;
      }
      get names() {
        const names = super.names;
        addExprNames(names, this.condition);
        if (this.else)
          addNames(names, this.else.names);
        return names;
      }
    };
    If.kind = "if";
    var For = class extends BlockNode {
    };
    For.kind = "for";
    var ForLoop = class extends For {
      constructor(iteration) {
        super();
        this.iteration = iteration;
      }
      render(opts) {
        return `for(${this.iteration})` + super.render(opts);
      }
      optimizeNames(names, constants) {
        if (!super.optimizeNames(names, constants))
          return;
        this.iteration = optimizeExpr(this.iteration, names, constants);
        return this;
      }
      get names() {
        return addNames(super.names, this.iteration.names);
      }
    };
    var ForRange = class extends For {
      constructor(varKind, name, from, to) {
        super();
        this.varKind = varKind;
        this.name = name;
        this.from = from;
        this.to = to;
      }
      render(opts) {
        const varKind = opts.es5 ? scope_1.varKinds.var : this.varKind;
        const { name, from, to } = this;
        return `for(${varKind} ${name}=${from}; ${name}<${to}; ${name}++)` + super.render(opts);
      }
      get names() {
        const names = addExprNames(super.names, this.from);
        return addExprNames(names, this.to);
      }
    };
    var ForIter = class extends For {
      constructor(loop, varKind, name, iterable) {
        super();
        this.loop = loop;
        this.varKind = varKind;
        this.name = name;
        this.iterable = iterable;
      }
      render(opts) {
        return `for(${this.varKind} ${this.name} ${this.loop} ${this.iterable})` + super.render(opts);
      }
      optimizeNames(names, constants) {
        if (!super.optimizeNames(names, constants))
          return;
        this.iterable = optimizeExpr(this.iterable, names, constants);
        return this;
      }
      get names() {
        return addNames(super.names, this.iterable.names);
      }
    };
    var Func = class extends BlockNode {
      constructor(name, args, async) {
        super();
        this.name = name;
        this.args = args;
        this.async = async;
      }
      render(opts) {
        const _async = this.async ? "async " : "";
        return `${_async}function ${this.name}(${this.args})` + super.render(opts);
      }
    };
    Func.kind = "func";
    var Return = class extends ParentNode {
      render(opts) {
        return "return " + super.render(opts);
      }
    };
    Return.kind = "return";
    var Try = class extends BlockNode {
      render(opts) {
        let code = "try" + super.render(opts);
        if (this.catch)
          code += this.catch.render(opts);
        if (this.finally)
          code += this.finally.render(opts);
        return code;
      }
      optimizeNodes() {
        var _a, _b;
        super.optimizeNodes();
        (_a = this.catch) === null || _a === void 0 ? void 0 : _a.optimizeNodes();
        (_b = this.finally) === null || _b === void 0 ? void 0 : _b.optimizeNodes();
        return this;
      }
      optimizeNames(names, constants) {
        var _a, _b;
        super.optimizeNames(names, constants);
        (_a = this.catch) === null || _a === void 0 ? void 0 : _a.optimizeNames(names, constants);
        (_b = this.finally) === null || _b === void 0 ? void 0 : _b.optimizeNames(names, constants);
        return this;
      }
      get names() {
        const names = super.names;
        if (this.catch)
          addNames(names, this.catch.names);
        if (this.finally)
          addNames(names, this.finally.names);
        return names;
      }
    };
    var Catch = class extends BlockNode {
      constructor(error2) {
        super();
        this.error = error2;
      }
      render(opts) {
        return `catch(${this.error})` + super.render(opts);
      }
    };
    Catch.kind = "catch";
    var Finally = class extends BlockNode {
      render(opts) {
        return "finally" + super.render(opts);
      }
    };
    Finally.kind = "finally";
    var CodeGen = class {
      constructor(extScope, opts = {}) {
        this._values = {};
        this._blockStarts = [];
        this._constants = {};
        this.opts = { ...opts, _n: opts.lines ? "\n" : "" };
        this._extScope = extScope;
        this._scope = new scope_1.Scope({ parent: extScope });
        this._nodes = [new Root()];
      }
      toString() {
        return this._root.render(this.opts);
      }
      // returns unique name in the internal scope
      name(prefix) {
        return this._scope.name(prefix);
      }
      // reserves unique name in the external scope
      scopeName(prefix) {
        return this._extScope.name(prefix);
      }
      // reserves unique name in the external scope and assigns value to it
      scopeValue(prefixOrName, value) {
        const name = this._extScope.value(prefixOrName, value);
        const vs = this._values[name.prefix] || (this._values[name.prefix] = /* @__PURE__ */ new Set());
        vs.add(name);
        return name;
      }
      getScopeValue(prefix, keyOrRef) {
        return this._extScope.getValue(prefix, keyOrRef);
      }
      // return code that assigns values in the external scope to the names that are used internally
      // (same names that were returned by gen.scopeName or gen.scopeValue)
      scopeRefs(scopeName) {
        return this._extScope.scopeRefs(scopeName, this._values);
      }
      scopeCode() {
        return this._extScope.scopeCode(this._values);
      }
      _def(varKind, nameOrPrefix, rhs, constant) {
        const name = this._scope.toName(nameOrPrefix);
        if (rhs !== void 0 && constant)
          this._constants[name.str] = rhs;
        this._leafNode(new Def(varKind, name, rhs));
        return name;
      }
      // `const` declaration (`var` in es5 mode)
      const(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.const, nameOrPrefix, rhs, _constant);
      }
      // `let` declaration with optional assignment (`var` in es5 mode)
      let(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.let, nameOrPrefix, rhs, _constant);
      }
      // `var` declaration with optional assignment
      var(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.var, nameOrPrefix, rhs, _constant);
      }
      // assignment code
      assign(lhs, rhs, sideEffects) {
        return this._leafNode(new Assign(lhs, rhs, sideEffects));
      }
      // `+=` code
      add(lhs, rhs) {
        return this._leafNode(new AssignOp(lhs, exports.operators.ADD, rhs));
      }
      // appends passed SafeExpr to code or executes Block
      code(c) {
        if (typeof c == "function")
          c();
        else if (c !== code_1.nil)
          this._leafNode(new AnyCode(c));
        return this;
      }
      // returns code for object literal for the passed argument list of key-value pairs
      object(...keyValues) {
        const code = ["{"];
        for (const [key, value] of keyValues) {
          if (code.length > 1)
            code.push(",");
          code.push(key);
          if (key !== value || this.opts.es5) {
            code.push(":");
            (0, code_1.addCodeArg)(code, value);
          }
        }
        code.push("}");
        return new code_1._Code(code);
      }
      // `if` clause (or statement if `thenBody` and, optionally, `elseBody` are passed)
      if(condition, thenBody, elseBody) {
        this._blockNode(new If(condition));
        if (thenBody && elseBody) {
          this.code(thenBody).else().code(elseBody).endIf();
        } else if (thenBody) {
          this.code(thenBody).endIf();
        } else if (elseBody) {
          throw new Error('CodeGen: "else" body without "then" body');
        }
        return this;
      }
      // `else if` clause - invalid without `if` or after `else` clauses
      elseIf(condition) {
        return this._elseNode(new If(condition));
      }
      // `else` clause - only valid after `if` or `else if` clauses
      else() {
        return this._elseNode(new Else());
      }
      // end `if` statement (needed if gen.if was used only with condition)
      endIf() {
        return this._endBlockNode(If, Else);
      }
      _for(node, forBody) {
        this._blockNode(node);
        if (forBody)
          this.code(forBody).endFor();
        return this;
      }
      // a generic `for` clause (or statement if `forBody` is passed)
      for(iteration, forBody) {
        return this._for(new ForLoop(iteration), forBody);
      }
      // `for` statement for a range of values
      forRange(nameOrPrefix, from, to, forBody, varKind = this.opts.es5 ? scope_1.varKinds.var : scope_1.varKinds.let) {
        const name = this._scope.toName(nameOrPrefix);
        return this._for(new ForRange(varKind, name, from, to), () => forBody(name));
      }
      // `for-of` statement (in es5 mode replace with a normal for loop)
      forOf(nameOrPrefix, iterable, forBody, varKind = scope_1.varKinds.const) {
        const name = this._scope.toName(nameOrPrefix);
        if (this.opts.es5) {
          const arr = iterable instanceof code_1.Name ? iterable : this.var("_arr", iterable);
          return this.forRange("_i", 0, (0, code_1._)`${arr}.length`, (i) => {
            this.var(name, (0, code_1._)`${arr}[${i}]`);
            forBody(name);
          });
        }
        return this._for(new ForIter("of", varKind, name, iterable), () => forBody(name));
      }
      // `for-in` statement.
      // With option `ownProperties` replaced with a `for-of` loop for object keys
      forIn(nameOrPrefix, obj, forBody, varKind = this.opts.es5 ? scope_1.varKinds.var : scope_1.varKinds.const) {
        if (this.opts.ownProperties) {
          return this.forOf(nameOrPrefix, (0, code_1._)`Object.keys(${obj})`, forBody);
        }
        const name = this._scope.toName(nameOrPrefix);
        return this._for(new ForIter("in", varKind, name, obj), () => forBody(name));
      }
      // end `for` loop
      endFor() {
        return this._endBlockNode(For);
      }
      // `label` statement
      label(label) {
        return this._leafNode(new Label(label));
      }
      // `break` statement
      break(label) {
        return this._leafNode(new Break(label));
      }
      // `return` statement
      return(value) {
        const node = new Return();
        this._blockNode(node);
        this.code(value);
        if (node.nodes.length !== 1)
          throw new Error('CodeGen: "return" should have one node');
        return this._endBlockNode(Return);
      }
      // `try` statement
      try(tryBody, catchCode, finallyCode) {
        if (!catchCode && !finallyCode)
          throw new Error('CodeGen: "try" without "catch" and "finally"');
        const node = new Try();
        this._blockNode(node);
        this.code(tryBody);
        if (catchCode) {
          const error2 = this.name("e");
          this._currNode = node.catch = new Catch(error2);
          catchCode(error2);
        }
        if (finallyCode) {
          this._currNode = node.finally = new Finally();
          this.code(finallyCode);
        }
        return this._endBlockNode(Catch, Finally);
      }
      // `throw` statement
      throw(error2) {
        return this._leafNode(new Throw(error2));
      }
      // start self-balancing block
      block(body, nodeCount) {
        this._blockStarts.push(this._nodes.length);
        if (body)
          this.code(body).endBlock(nodeCount);
        return this;
      }
      // end the current self-balancing block
      endBlock(nodeCount) {
        const len = this._blockStarts.pop();
        if (len === void 0)
          throw new Error("CodeGen: not in self-balancing block");
        const toClose = this._nodes.length - len;
        if (toClose < 0 || nodeCount !== void 0 && toClose !== nodeCount) {
          throw new Error(`CodeGen: wrong number of nodes: ${toClose} vs ${nodeCount} expected`);
        }
        this._nodes.length = len;
        return this;
      }
      // `function` heading (or definition if funcBody is passed)
      func(name, args = code_1.nil, async, funcBody) {
        this._blockNode(new Func(name, args, async));
        if (funcBody)
          this.code(funcBody).endFunc();
        return this;
      }
      // end function definition
      endFunc() {
        return this._endBlockNode(Func);
      }
      optimize(n = 1) {
        while (n-- > 0) {
          this._root.optimizeNodes();
          this._root.optimizeNames(this._root.names, this._constants);
        }
      }
      _leafNode(node) {
        this._currNode.nodes.push(node);
        return this;
      }
      _blockNode(node) {
        this._currNode.nodes.push(node);
        this._nodes.push(node);
      }
      _endBlockNode(N1, N2) {
        const n = this._currNode;
        if (n instanceof N1 || N2 && n instanceof N2) {
          this._nodes.pop();
          return this;
        }
        throw new Error(`CodeGen: not in block "${N2 ? `${N1.kind}/${N2.kind}` : N1.kind}"`);
      }
      _elseNode(node) {
        const n = this._currNode;
        if (!(n instanceof If)) {
          throw new Error('CodeGen: "else" without "if"');
        }
        this._currNode = n.else = node;
        return this;
      }
      get _root() {
        return this._nodes[0];
      }
      get _currNode() {
        const ns = this._nodes;
        return ns[ns.length - 1];
      }
      set _currNode(node) {
        const ns = this._nodes;
        ns[ns.length - 1] = node;
      }
    };
    exports.CodeGen = CodeGen;
    function addNames(names, from) {
      for (const n in from)
        names[n] = (names[n] || 0) + (from[n] || 0);
      return names;
    }
    function addExprNames(names, from) {
      return from instanceof code_1._CodeOrName ? addNames(names, from.names) : names;
    }
    function optimizeExpr(expr, names, constants) {
      if (expr instanceof code_1.Name)
        return replaceName(expr);
      if (!canOptimize(expr))
        return expr;
      return new code_1._Code(expr._items.reduce((items, c) => {
        if (c instanceof code_1.Name)
          c = replaceName(c);
        if (c instanceof code_1._Code)
          items.push(...c._items);
        else
          items.push(c);
        return items;
      }, []));
      function replaceName(n) {
        const c = constants[n.str];
        if (c === void 0 || names[n.str] !== 1)
          return n;
        delete names[n.str];
        return c;
      }
      function canOptimize(e) {
        return e instanceof code_1._Code && e._items.some((c) => c instanceof code_1.Name && names[c.str] === 1 && constants[c.str] !== void 0);
      }
    }
    function subtractNames(names, from) {
      for (const n in from)
        names[n] = (names[n] || 0) - (from[n] || 0);
    }
    function not(x) {
      return typeof x == "boolean" || typeof x == "number" || x === null ? !x : (0, code_1._)`!${par(x)}`;
    }
    exports.not = not;
    var andCode = mappend(exports.operators.AND);
    function and(...args) {
      return args.reduce(andCode);
    }
    exports.and = and;
    var orCode = mappend(exports.operators.OR);
    function or(...args) {
      return args.reduce(orCode);
    }
    exports.or = or;
    function mappend(op) {
      return (x, y) => x === code_1.nil ? y : y === code_1.nil ? x : (0, code_1._)`${par(x)} ${op} ${par(y)}`;
    }
    function par(x) {
      return x instanceof code_1.Name ? x : (0, code_1._)`(${x})`;
    }
  }
});

// node_modules/ajv/dist/compile/util.js
var require_util = __commonJS({
  "node_modules/ajv/dist/compile/util.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.checkStrictMode = exports.getErrorPath = exports.Type = exports.useFunc = exports.setEvaluated = exports.evaluatedPropsToName = exports.mergeEvaluated = exports.eachItem = exports.unescapeJsonPointer = exports.escapeJsonPointer = exports.escapeFragment = exports.unescapeFragment = exports.schemaRefOrVal = exports.schemaHasRulesButRef = exports.schemaHasRules = exports.checkUnknownRules = exports.alwaysValidSchema = exports.toHash = void 0;
    var codegen_1 = require_codegen();
    var code_1 = require_code();
    function toHash(arr) {
      const hash = {};
      for (const item of arr)
        hash[item] = true;
      return hash;
    }
    exports.toHash = toHash;
    function alwaysValidSchema(it, schema) {
      if (typeof schema == "boolean")
        return schema;
      if (Object.keys(schema).length === 0)
        return true;
      checkUnknownRules(it, schema);
      return !schemaHasRules(schema, it.self.RULES.all);
    }
    exports.alwaysValidSchema = alwaysValidSchema;
    function checkUnknownRules(it, schema = it.schema) {
      const { opts, self } = it;
      if (!opts.strictSchema)
        return;
      if (typeof schema === "boolean")
        return;
      const rules = self.RULES.keywords;
      for (const key in schema) {
        if (!rules[key])
          checkStrictMode(it, `unknown keyword: "${key}"`);
      }
    }
    exports.checkUnknownRules = checkUnknownRules;
    function schemaHasRules(schema, rules) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (rules[key])
          return true;
      return false;
    }
    exports.schemaHasRules = schemaHasRules;
    function schemaHasRulesButRef(schema, RULES) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (key !== "$ref" && RULES.all[key])
          return true;
      return false;
    }
    exports.schemaHasRulesButRef = schemaHasRulesButRef;
    function schemaRefOrVal({ topSchemaRef, schemaPath }, schema, keyword, $data) {
      if (!$data) {
        if (typeof schema == "number" || typeof schema == "boolean")
          return schema;
        if (typeof schema == "string")
          return (0, codegen_1._)`${schema}`;
      }
      return (0, codegen_1._)`${topSchemaRef}${schemaPath}${(0, codegen_1.getProperty)(keyword)}`;
    }
    exports.schemaRefOrVal = schemaRefOrVal;
    function unescapeFragment(str) {
      return unescapeJsonPointer(decodeURIComponent(str));
    }
    exports.unescapeFragment = unescapeFragment;
    function escapeFragment(str) {
      return encodeURIComponent(escapeJsonPointer(str));
    }
    exports.escapeFragment = escapeFragment;
    function escapeJsonPointer(str) {
      if (typeof str == "number")
        return `${str}`;
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
    exports.escapeJsonPointer = escapeJsonPointer;
    function unescapeJsonPointer(str) {
      return str.replace(/~1/g, "/").replace(/~0/g, "~");
    }
    exports.unescapeJsonPointer = unescapeJsonPointer;
    function eachItem(xs, f) {
      if (Array.isArray(xs)) {
        for (const x of xs)
          f(x);
      } else {
        f(xs);
      }
    }
    exports.eachItem = eachItem;
    function makeMergeEvaluated({ mergeNames, mergeToName, mergeValues: mergeValues2, resultToName }) {
      return (gen, from, to, toName) => {
        const res = to === void 0 ? from : to instanceof codegen_1.Name ? (from instanceof codegen_1.Name ? mergeNames(gen, from, to) : mergeToName(gen, from, to), to) : from instanceof codegen_1.Name ? (mergeToName(gen, to, from), from) : mergeValues2(from, to);
        return toName === codegen_1.Name && !(res instanceof codegen_1.Name) ? resultToName(gen, res) : res;
      };
    }
    exports.mergeEvaluated = {
      props: makeMergeEvaluated({
        mergeNames: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true && ${from} !== undefined`, () => {
          gen.if((0, codegen_1._)`${from} === true`, () => gen.assign(to, true), () => gen.assign(to, (0, codegen_1._)`${to} || {}`).code((0, codegen_1._)`Object.assign(${to}, ${from})`));
        }),
        mergeToName: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true`, () => {
          if (from === true) {
            gen.assign(to, true);
          } else {
            gen.assign(to, (0, codegen_1._)`${to} || {}`);
            setEvaluated(gen, to, from);
          }
        }),
        mergeValues: (from, to) => from === true ? true : { ...from, ...to },
        resultToName: evaluatedPropsToName
      }),
      items: makeMergeEvaluated({
        mergeNames: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true && ${from} !== undefined`, () => gen.assign(to, (0, codegen_1._)`${from} === true ? true : ${to} > ${from} ? ${to} : ${from}`)),
        mergeToName: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true`, () => gen.assign(to, from === true ? true : (0, codegen_1._)`${to} > ${from} ? ${to} : ${from}`)),
        mergeValues: (from, to) => from === true ? true : Math.max(from, to),
        resultToName: (gen, items) => gen.var("items", items)
      })
    };
    function evaluatedPropsToName(gen, ps) {
      if (ps === true)
        return gen.var("props", true);
      const props = gen.var("props", (0, codegen_1._)`{}`);
      if (ps !== void 0)
        setEvaluated(gen, props, ps);
      return props;
    }
    exports.evaluatedPropsToName = evaluatedPropsToName;
    function setEvaluated(gen, props, ps) {
      Object.keys(ps).forEach((p) => gen.assign((0, codegen_1._)`${props}${(0, codegen_1.getProperty)(p)}`, true));
    }
    exports.setEvaluated = setEvaluated;
    var snippets = {};
    function useFunc(gen, f) {
      return gen.scopeValue("func", {
        ref: f,
        code: snippets[f.code] || (snippets[f.code] = new code_1._Code(f.code))
      });
    }
    exports.useFunc = useFunc;
    var Type;
    (function(Type2) {
      Type2[Type2["Num"] = 0] = "Num";
      Type2[Type2["Str"] = 1] = "Str";
    })(Type || (exports.Type = Type = {}));
    function getErrorPath(dataProp, dataPropType, jsPropertySyntax) {
      if (dataProp instanceof codegen_1.Name) {
        const isNumber = dataPropType === Type.Num;
        return jsPropertySyntax ? isNumber ? (0, codegen_1._)`"[" + ${dataProp} + "]"` : (0, codegen_1._)`"['" + ${dataProp} + "']"` : isNumber ? (0, codegen_1._)`"/" + ${dataProp}` : (0, codegen_1._)`"/" + ${dataProp}.replace(/~/g, "~0").replace(/\\//g, "~1")`;
      }
      return jsPropertySyntax ? (0, codegen_1.getProperty)(dataProp).toString() : "/" + escapeJsonPointer(dataProp);
    }
    exports.getErrorPath = getErrorPath;
    function checkStrictMode(it, msg, mode = it.opts.strictSchema) {
      if (!mode)
        return;
      msg = `strict mode: ${msg}`;
      if (mode === true)
        throw new Error(msg);
      it.self.logger.warn(msg);
    }
    exports.checkStrictMode = checkStrictMode;
  }
});

// node_modules/ajv/dist/compile/names.js
var require_names = __commonJS({
  "node_modules/ajv/dist/compile/names.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var names = {
      // validation function arguments
      data: new codegen_1.Name("data"),
      // data passed to validation function
      // args passed from referencing schema
      valCxt: new codegen_1.Name("valCxt"),
      // validation/data context - should not be used directly, it is destructured to the names below
      instancePath: new codegen_1.Name("instancePath"),
      parentData: new codegen_1.Name("parentData"),
      parentDataProperty: new codegen_1.Name("parentDataProperty"),
      rootData: new codegen_1.Name("rootData"),
      // root data - same as the data passed to the first/top validation function
      dynamicAnchors: new codegen_1.Name("dynamicAnchors"),
      // used to support recursiveRef and dynamicRef
      // function scoped variables
      vErrors: new codegen_1.Name("vErrors"),
      // null or array of validation errors
      errors: new codegen_1.Name("errors"),
      // counter of validation errors
      this: new codegen_1.Name("this"),
      // "globals"
      self: new codegen_1.Name("self"),
      scope: new codegen_1.Name("scope"),
      // JTD serialize/parse name for JSON string and position
      json: new codegen_1.Name("json"),
      jsonPos: new codegen_1.Name("jsonPos"),
      jsonLen: new codegen_1.Name("jsonLen"),
      jsonPart: new codegen_1.Name("jsonPart")
    };
    exports.default = names;
  }
});

// node_modules/ajv/dist/compile/errors.js
var require_errors = __commonJS({
  "node_modules/ajv/dist/compile/errors.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.extendErrors = exports.resetErrorsCount = exports.reportExtraError = exports.reportError = exports.keyword$DataError = exports.keywordError = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    exports.keywordError = {
      message: ({ keyword }) => (0, codegen_1.str)`must pass "${keyword}" keyword validation`
    };
    exports.keyword$DataError = {
      message: ({ keyword, schemaType }) => schemaType ? (0, codegen_1.str)`"${keyword}" keyword must be ${schemaType} ($data)` : (0, codegen_1.str)`"${keyword}" keyword is invalid ($data)`
    };
    function reportError(cxt, error2 = exports.keywordError, errorPaths, overrideAllErrors) {
      const { it } = cxt;
      const { gen, compositeRule, allErrors } = it;
      const errObj = errorObjectCode(cxt, error2, errorPaths);
      if (overrideAllErrors !== null && overrideAllErrors !== void 0 ? overrideAllErrors : compositeRule || allErrors) {
        addError(gen, errObj);
      } else {
        returnErrors(it, (0, codegen_1._)`[${errObj}]`);
      }
    }
    exports.reportError = reportError;
    function reportExtraError(cxt, error2 = exports.keywordError, errorPaths) {
      const { it } = cxt;
      const { gen, compositeRule, allErrors } = it;
      const errObj = errorObjectCode(cxt, error2, errorPaths);
      addError(gen, errObj);
      if (!(compositeRule || allErrors)) {
        returnErrors(it, names_1.default.vErrors);
      }
    }
    exports.reportExtraError = reportExtraError;
    function resetErrorsCount(gen, errsCount) {
      gen.assign(names_1.default.errors, errsCount);
      gen.if((0, codegen_1._)`${names_1.default.vErrors} !== null`, () => gen.if(errsCount, () => gen.assign((0, codegen_1._)`${names_1.default.vErrors}.length`, errsCount), () => gen.assign(names_1.default.vErrors, null)));
    }
    exports.resetErrorsCount = resetErrorsCount;
    function extendErrors({ gen, keyword, schemaValue, data, errsCount, it }) {
      if (errsCount === void 0)
        throw new Error("ajv implementation error");
      const err = gen.name("err");
      gen.forRange("i", errsCount, names_1.default.errors, (i) => {
        gen.const(err, (0, codegen_1._)`${names_1.default.vErrors}[${i}]`);
        gen.if((0, codegen_1._)`${err}.instancePath === undefined`, () => gen.assign((0, codegen_1._)`${err}.instancePath`, (0, codegen_1.strConcat)(names_1.default.instancePath, it.errorPath)));
        gen.assign((0, codegen_1._)`${err}.schemaPath`, (0, codegen_1.str)`${it.errSchemaPath}/${keyword}`);
        if (it.opts.verbose) {
          gen.assign((0, codegen_1._)`${err}.schema`, schemaValue);
          gen.assign((0, codegen_1._)`${err}.data`, data);
        }
      });
    }
    exports.extendErrors = extendErrors;
    function addError(gen, errObj) {
      const err = gen.const("err", errObj);
      gen.if((0, codegen_1._)`${names_1.default.vErrors} === null`, () => gen.assign(names_1.default.vErrors, (0, codegen_1._)`[${err}]`), (0, codegen_1._)`${names_1.default.vErrors}.push(${err})`);
      gen.code((0, codegen_1._)`${names_1.default.errors}++`);
    }
    function returnErrors(it, errs) {
      const { gen, validateName, schemaEnv } = it;
      if (schemaEnv.$async) {
        gen.throw((0, codegen_1._)`new ${it.ValidationError}(${errs})`);
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, errs);
        gen.return(false);
      }
    }
    var E = {
      keyword: new codegen_1.Name("keyword"),
      schemaPath: new codegen_1.Name("schemaPath"),
      // also used in JTD errors
      params: new codegen_1.Name("params"),
      propertyName: new codegen_1.Name("propertyName"),
      message: new codegen_1.Name("message"),
      schema: new codegen_1.Name("schema"),
      parentSchema: new codegen_1.Name("parentSchema")
    };
    function errorObjectCode(cxt, error2, errorPaths) {
      const { createErrors } = cxt.it;
      if (createErrors === false)
        return (0, codegen_1._)`{}`;
      return errorObject(cxt, error2, errorPaths);
    }
    function errorObject(cxt, error2, errorPaths = {}) {
      const { gen, it } = cxt;
      const keyValues = [
        errorInstancePath(it, errorPaths),
        errorSchemaPath(cxt, errorPaths)
      ];
      extraErrorProps(cxt, error2, keyValues);
      return gen.object(...keyValues);
    }
    function errorInstancePath({ errorPath }, { instancePath }) {
      const instPath = instancePath ? (0, codegen_1.str)`${errorPath}${(0, util_1.getErrorPath)(instancePath, util_1.Type.Str)}` : errorPath;
      return [names_1.default.instancePath, (0, codegen_1.strConcat)(names_1.default.instancePath, instPath)];
    }
    function errorSchemaPath({ keyword, it: { errSchemaPath } }, { schemaPath, parentSchema }) {
      let schPath = parentSchema ? errSchemaPath : (0, codegen_1.str)`${errSchemaPath}/${keyword}`;
      if (schemaPath) {
        schPath = (0, codegen_1.str)`${schPath}${(0, util_1.getErrorPath)(schemaPath, util_1.Type.Str)}`;
      }
      return [E.schemaPath, schPath];
    }
    function extraErrorProps(cxt, { params, message }, keyValues) {
      const { keyword, data, schemaValue, it } = cxt;
      const { opts, propertyName, topSchemaRef, schemaPath } = it;
      keyValues.push([E.keyword, keyword], [E.params, typeof params == "function" ? params(cxt) : params || (0, codegen_1._)`{}`]);
      if (opts.messages) {
        keyValues.push([E.message, typeof message == "function" ? message(cxt) : message]);
      }
      if (opts.verbose) {
        keyValues.push([E.schema, schemaValue], [E.parentSchema, (0, codegen_1._)`${topSchemaRef}${schemaPath}`], [names_1.default.data, data]);
      }
      if (propertyName)
        keyValues.push([E.propertyName, propertyName]);
    }
  }
});

// node_modules/ajv/dist/compile/validate/boolSchema.js
var require_boolSchema = __commonJS({
  "node_modules/ajv/dist/compile/validate/boolSchema.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.boolOrEmptySchema = exports.topBoolOrEmptySchema = void 0;
    var errors_1 = require_errors();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var boolError = {
      message: "boolean schema is false"
    };
    function topBoolOrEmptySchema(it) {
      const { gen, schema, validateName } = it;
      if (schema === false) {
        falseSchemaError(it, false);
      } else if (typeof schema == "object" && schema.$async === true) {
        gen.return(names_1.default.data);
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, null);
        gen.return(true);
      }
    }
    exports.topBoolOrEmptySchema = topBoolOrEmptySchema;
    function boolOrEmptySchema(it, valid) {
      const { gen, schema } = it;
      if (schema === false) {
        gen.var(valid, false);
        falseSchemaError(it);
      } else {
        gen.var(valid, true);
      }
    }
    exports.boolOrEmptySchema = boolOrEmptySchema;
    function falseSchemaError(it, overrideAllErrors) {
      const { gen, data } = it;
      const cxt = {
        gen,
        keyword: "false schema",
        data,
        schema: false,
        schemaCode: false,
        schemaValue: false,
        params: {},
        it
      };
      (0, errors_1.reportError)(cxt, boolError, void 0, overrideAllErrors);
    }
  }
});

// node_modules/ajv/dist/compile/rules.js
var require_rules = __commonJS({
  "node_modules/ajv/dist/compile/rules.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getRules = exports.isJSONType = void 0;
    var _jsonTypes = ["string", "number", "integer", "boolean", "null", "object", "array"];
    var jsonTypes = new Set(_jsonTypes);
    function isJSONType(x) {
      return typeof x == "string" && jsonTypes.has(x);
    }
    exports.isJSONType = isJSONType;
    function getRules() {
      const groups = {
        number: { type: "number", rules: [] },
        string: { type: "string", rules: [] },
        array: { type: "array", rules: [] },
        object: { type: "object", rules: [] }
      };
      return {
        types: { ...groups, integer: true, boolean: true, null: true },
        rules: [{ rules: [] }, groups.number, groups.string, groups.array, groups.object],
        post: { rules: [] },
        all: {},
        keywords: {}
      };
    }
    exports.getRules = getRules;
  }
});

// node_modules/ajv/dist/compile/validate/applicability.js
var require_applicability = __commonJS({
  "node_modules/ajv/dist/compile/validate/applicability.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.shouldUseRule = exports.shouldUseGroup = exports.schemaHasRulesForType = void 0;
    function schemaHasRulesForType({ schema, self }, type) {
      const group = self.RULES.types[type];
      return group && group !== true && shouldUseGroup(schema, group);
    }
    exports.schemaHasRulesForType = schemaHasRulesForType;
    function shouldUseGroup(schema, group) {
      return group.rules.some((rule) => shouldUseRule(schema, rule));
    }
    exports.shouldUseGroup = shouldUseGroup;
    function shouldUseRule(schema, rule) {
      var _a;
      return schema[rule.keyword] !== void 0 || ((_a = rule.definition.implements) === null || _a === void 0 ? void 0 : _a.some((kwd) => schema[kwd] !== void 0));
    }
    exports.shouldUseRule = shouldUseRule;
  }
});

// node_modules/ajv/dist/compile/validate/dataType.js
var require_dataType = __commonJS({
  "node_modules/ajv/dist/compile/validate/dataType.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.reportTypeError = exports.checkDataTypes = exports.checkDataType = exports.coerceAndCheckDataType = exports.getJSONTypes = exports.getSchemaTypes = exports.DataType = void 0;
    var rules_1 = require_rules();
    var applicability_1 = require_applicability();
    var errors_1 = require_errors();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var DataType;
    (function(DataType2) {
      DataType2[DataType2["Correct"] = 0] = "Correct";
      DataType2[DataType2["Wrong"] = 1] = "Wrong";
    })(DataType || (exports.DataType = DataType = {}));
    function getSchemaTypes(schema) {
      const types = getJSONTypes(schema.type);
      const hasNull = types.includes("null");
      if (hasNull) {
        if (schema.nullable === false)
          throw new Error("type: null contradicts nullable: false");
      } else {
        if (!types.length && schema.nullable !== void 0) {
          throw new Error('"nullable" cannot be used without "type"');
        }
        if (schema.nullable === true)
          types.push("null");
      }
      return types;
    }
    exports.getSchemaTypes = getSchemaTypes;
    function getJSONTypes(ts) {
      const types = Array.isArray(ts) ? ts : ts ? [ts] : [];
      if (types.every(rules_1.isJSONType))
        return types;
      throw new Error("type must be JSONType or JSONType[]: " + types.join(","));
    }
    exports.getJSONTypes = getJSONTypes;
    function coerceAndCheckDataType(it, types) {
      const { gen, data, opts } = it;
      const coerceTo = coerceToTypes(types, opts.coerceTypes);
      const checkTypes = types.length > 0 && !(coerceTo.length === 0 && types.length === 1 && (0, applicability_1.schemaHasRulesForType)(it, types[0]));
      if (checkTypes) {
        const wrongType = checkDataTypes(types, data, opts.strictNumbers, DataType.Wrong);
        gen.if(wrongType, () => {
          if (coerceTo.length)
            coerceData(it, types, coerceTo);
          else
            reportTypeError(it);
        });
      }
      return checkTypes;
    }
    exports.coerceAndCheckDataType = coerceAndCheckDataType;
    var COERCIBLE = /* @__PURE__ */ new Set(["string", "number", "integer", "boolean", "null"]);
    function coerceToTypes(types, coerceTypes) {
      return coerceTypes ? types.filter((t) => COERCIBLE.has(t) || coerceTypes === "array" && t === "array") : [];
    }
    function coerceData(it, types, coerceTo) {
      const { gen, data, opts } = it;
      const dataType = gen.let("dataType", (0, codegen_1._)`typeof ${data}`);
      const coerced = gen.let("coerced", (0, codegen_1._)`undefined`);
      if (opts.coerceTypes === "array") {
        gen.if((0, codegen_1._)`${dataType} == 'object' && Array.isArray(${data}) && ${data}.length == 1`, () => gen.assign(data, (0, codegen_1._)`${data}[0]`).assign(dataType, (0, codegen_1._)`typeof ${data}`).if(checkDataTypes(types, data, opts.strictNumbers), () => gen.assign(coerced, data)));
      }
      gen.if((0, codegen_1._)`${coerced} !== undefined`);
      for (const t of coerceTo) {
        if (COERCIBLE.has(t) || t === "array" && opts.coerceTypes === "array") {
          coerceSpecificType(t);
        }
      }
      gen.else();
      reportTypeError(it);
      gen.endIf();
      gen.if((0, codegen_1._)`${coerced} !== undefined`, () => {
        gen.assign(data, coerced);
        assignParentData(it, coerced);
      });
      function coerceSpecificType(t) {
        switch (t) {
          case "string":
            gen.elseIf((0, codegen_1._)`${dataType} == "number" || ${dataType} == "boolean"`).assign(coerced, (0, codegen_1._)`"" + ${data}`).elseIf((0, codegen_1._)`${data} === null`).assign(coerced, (0, codegen_1._)`""`);
            return;
          case "number":
            gen.elseIf((0, codegen_1._)`${dataType} == "boolean" || ${data} === null
              || (${dataType} == "string" && ${data} && ${data} == +${data})`).assign(coerced, (0, codegen_1._)`+${data}`);
            return;
          case "integer":
            gen.elseIf((0, codegen_1._)`${dataType} === "boolean" || ${data} === null
              || (${dataType} === "string" && ${data} && ${data} == +${data} && !(${data} % 1))`).assign(coerced, (0, codegen_1._)`+${data}`);
            return;
          case "boolean":
            gen.elseIf((0, codegen_1._)`${data} === "false" || ${data} === 0 || ${data} === null`).assign(coerced, false).elseIf((0, codegen_1._)`${data} === "true" || ${data} === 1`).assign(coerced, true);
            return;
          case "null":
            gen.elseIf((0, codegen_1._)`${data} === "" || ${data} === 0 || ${data} === false`);
            gen.assign(coerced, null);
            return;
          case "array":
            gen.elseIf((0, codegen_1._)`${dataType} === "string" || ${dataType} === "number"
              || ${dataType} === "boolean" || ${data} === null`).assign(coerced, (0, codegen_1._)`[${data}]`);
        }
      }
    }
    function assignParentData({ gen, parentData, parentDataProperty }, expr) {
      gen.if((0, codegen_1._)`${parentData} !== undefined`, () => gen.assign((0, codegen_1._)`${parentData}[${parentDataProperty}]`, expr));
    }
    function checkDataType(dataType, data, strictNums, correct = DataType.Correct) {
      const EQ = correct === DataType.Correct ? codegen_1.operators.EQ : codegen_1.operators.NEQ;
      let cond;
      switch (dataType) {
        case "null":
          return (0, codegen_1._)`${data} ${EQ} null`;
        case "array":
          cond = (0, codegen_1._)`Array.isArray(${data})`;
          break;
        case "object":
          cond = (0, codegen_1._)`${data} && typeof ${data} == "object" && !Array.isArray(${data})`;
          break;
        case "integer":
          cond = numCond((0, codegen_1._)`!(${data} % 1) && !isNaN(${data})`);
          break;
        case "number":
          cond = numCond();
          break;
        default:
          return (0, codegen_1._)`typeof ${data} ${EQ} ${dataType}`;
      }
      return correct === DataType.Correct ? cond : (0, codegen_1.not)(cond);
      function numCond(_cond = codegen_1.nil) {
        return (0, codegen_1.and)((0, codegen_1._)`typeof ${data} == "number"`, _cond, strictNums ? (0, codegen_1._)`isFinite(${data})` : codegen_1.nil);
      }
    }
    exports.checkDataType = checkDataType;
    function checkDataTypes(dataTypes, data, strictNums, correct) {
      if (dataTypes.length === 1) {
        return checkDataType(dataTypes[0], data, strictNums, correct);
      }
      let cond;
      const types = (0, util_1.toHash)(dataTypes);
      if (types.array && types.object) {
        const notObj = (0, codegen_1._)`typeof ${data} != "object"`;
        cond = types.null ? notObj : (0, codegen_1._)`!${data} || ${notObj}`;
        delete types.null;
        delete types.array;
        delete types.object;
      } else {
        cond = codegen_1.nil;
      }
      if (types.number)
        delete types.integer;
      for (const t in types)
        cond = (0, codegen_1.and)(cond, checkDataType(t, data, strictNums, correct));
      return cond;
    }
    exports.checkDataTypes = checkDataTypes;
    var typeError = {
      message: ({ schema }) => `must be ${schema}`,
      params: ({ schema, schemaValue }) => typeof schema == "string" ? (0, codegen_1._)`{type: ${schema}}` : (0, codegen_1._)`{type: ${schemaValue}}`
    };
    function reportTypeError(it) {
      const cxt = getTypeErrorContext(it);
      (0, errors_1.reportError)(cxt, typeError);
    }
    exports.reportTypeError = reportTypeError;
    function getTypeErrorContext(it) {
      const { gen, data, schema } = it;
      const schemaCode = (0, util_1.schemaRefOrVal)(it, schema, "type");
      return {
        gen,
        keyword: "type",
        data,
        schema: schema.type,
        schemaCode,
        schemaValue: schemaCode,
        parentSchema: schema,
        params: {},
        it
      };
    }
  }
});

// node_modules/ajv/dist/compile/validate/defaults.js
var require_defaults = __commonJS({
  "node_modules/ajv/dist/compile/validate/defaults.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.assignDefaults = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    function assignDefaults(it, ty) {
      const { properties, items } = it.schema;
      if (ty === "object" && properties) {
        for (const key in properties) {
          assignDefault(it, key, properties[key].default);
        }
      } else if (ty === "array" && Array.isArray(items)) {
        items.forEach((sch, i) => assignDefault(it, i, sch.default));
      }
    }
    exports.assignDefaults = assignDefaults;
    function assignDefault(it, prop, defaultValue) {
      const { gen, compositeRule, data, opts } = it;
      if (defaultValue === void 0)
        return;
      const childData = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(prop)}`;
      if (compositeRule) {
        (0, util_1.checkStrictMode)(it, `default is ignored for: ${childData}`);
        return;
      }
      let condition = (0, codegen_1._)`${childData} === undefined`;
      if (opts.useDefaults === "empty") {
        condition = (0, codegen_1._)`${condition} || ${childData} === null || ${childData} === ""`;
      }
      gen.if(condition, (0, codegen_1._)`${childData} = ${(0, codegen_1.stringify)(defaultValue)}`);
    }
  }
});

// node_modules/ajv/dist/vocabularies/code.js
var require_code2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/code.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateUnion = exports.validateArray = exports.usePattern = exports.callValidateCode = exports.schemaProperties = exports.allSchemaProperties = exports.noPropertyInData = exports.propertyInData = exports.isOwnProperty = exports.hasPropFunc = exports.reportMissingProp = exports.checkMissingProp = exports.checkReportMissingProp = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    var util_2 = require_util();
    function checkReportMissingProp(cxt, prop) {
      const { gen, data, it } = cxt;
      gen.if(noPropertyInData(gen, data, prop, it.opts.ownProperties), () => {
        cxt.setParams({ missingProperty: (0, codegen_1._)`${prop}` }, true);
        cxt.error();
      });
    }
    exports.checkReportMissingProp = checkReportMissingProp;
    function checkMissingProp({ gen, data, it: { opts } }, properties, missing) {
      return (0, codegen_1.or)(...properties.map((prop) => (0, codegen_1.and)(noPropertyInData(gen, data, prop, opts.ownProperties), (0, codegen_1._)`${missing} = ${prop}`)));
    }
    exports.checkMissingProp = checkMissingProp;
    function reportMissingProp(cxt, missing) {
      cxt.setParams({ missingProperty: missing }, true);
      cxt.error();
    }
    exports.reportMissingProp = reportMissingProp;
    function hasPropFunc(gen) {
      return gen.scopeValue("func", {
        // eslint-disable-next-line @typescript-eslint/unbound-method
        ref: Object.prototype.hasOwnProperty,
        code: (0, codegen_1._)`Object.prototype.hasOwnProperty`
      });
    }
    exports.hasPropFunc = hasPropFunc;
    function isOwnProperty(gen, data, property) {
      return (0, codegen_1._)`${hasPropFunc(gen)}.call(${data}, ${property})`;
    }
    exports.isOwnProperty = isOwnProperty;
    function propertyInData(gen, data, property, ownProperties) {
      const cond = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(property)} !== undefined`;
      return ownProperties ? (0, codegen_1._)`${cond} && ${isOwnProperty(gen, data, property)}` : cond;
    }
    exports.propertyInData = propertyInData;
    function noPropertyInData(gen, data, property, ownProperties) {
      const cond = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(property)} === undefined`;
      return ownProperties ? (0, codegen_1.or)(cond, (0, codegen_1.not)(isOwnProperty(gen, data, property))) : cond;
    }
    exports.noPropertyInData = noPropertyInData;
    function allSchemaProperties(schemaMap) {
      return schemaMap ? Object.keys(schemaMap).filter((p) => p !== "__proto__") : [];
    }
    exports.allSchemaProperties = allSchemaProperties;
    function schemaProperties(it, schemaMap) {
      return allSchemaProperties(schemaMap).filter((p) => !(0, util_1.alwaysValidSchema)(it, schemaMap[p]));
    }
    exports.schemaProperties = schemaProperties;
    function callValidateCode({ schemaCode, data, it: { gen, topSchemaRef, schemaPath, errorPath }, it }, func, context, passSchema) {
      const dataAndSchema = passSchema ? (0, codegen_1._)`${schemaCode}, ${data}, ${topSchemaRef}${schemaPath}` : data;
      const valCxt = [
        [names_1.default.instancePath, (0, codegen_1.strConcat)(names_1.default.instancePath, errorPath)],
        [names_1.default.parentData, it.parentData],
        [names_1.default.parentDataProperty, it.parentDataProperty],
        [names_1.default.rootData, names_1.default.rootData]
      ];
      if (it.opts.dynamicRef)
        valCxt.push([names_1.default.dynamicAnchors, names_1.default.dynamicAnchors]);
      const args = (0, codegen_1._)`${dataAndSchema}, ${gen.object(...valCxt)}`;
      return context !== codegen_1.nil ? (0, codegen_1._)`${func}.call(${context}, ${args})` : (0, codegen_1._)`${func}(${args})`;
    }
    exports.callValidateCode = callValidateCode;
    var newRegExp = (0, codegen_1._)`new RegExp`;
    function usePattern({ gen, it: { opts } }, pattern) {
      const u = opts.unicodeRegExp ? "u" : "";
      const { regExp } = opts.code;
      const rx = regExp(pattern, u);
      return gen.scopeValue("pattern", {
        key: rx.toString(),
        ref: rx,
        code: (0, codegen_1._)`${regExp.code === "new RegExp" ? newRegExp : (0, util_2.useFunc)(gen, regExp)}(${pattern}, ${u})`
      });
    }
    exports.usePattern = usePattern;
    function validateArray(cxt) {
      const { gen, data, keyword, it } = cxt;
      const valid = gen.name("valid");
      if (it.allErrors) {
        const validArr = gen.let("valid", true);
        validateItems(() => gen.assign(validArr, false));
        return validArr;
      }
      gen.var(valid, true);
      validateItems(() => gen.break());
      return valid;
      function validateItems(notValid) {
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        gen.forRange("i", 0, len, (i) => {
          cxt.subschema({
            keyword,
            dataProp: i,
            dataPropType: util_1.Type.Num
          }, valid);
          gen.if((0, codegen_1.not)(valid), notValid);
        });
      }
    }
    exports.validateArray = validateArray;
    function validateUnion(cxt) {
      const { gen, schema, keyword, it } = cxt;
      if (!Array.isArray(schema))
        throw new Error("ajv implementation error");
      const alwaysValid = schema.some((sch) => (0, util_1.alwaysValidSchema)(it, sch));
      if (alwaysValid && !it.opts.unevaluated)
        return;
      const valid = gen.let("valid", false);
      const schValid = gen.name("_valid");
      gen.block(() => schema.forEach((_sch, i) => {
        const schCxt = cxt.subschema({
          keyword,
          schemaProp: i,
          compositeRule: true
        }, schValid);
        gen.assign(valid, (0, codegen_1._)`${valid} || ${schValid}`);
        const merged = cxt.mergeValidEvaluated(schCxt, schValid);
        if (!merged)
          gen.if((0, codegen_1.not)(valid));
      }));
      cxt.result(valid, () => cxt.reset(), () => cxt.error(true));
    }
    exports.validateUnion = validateUnion;
  }
});

// node_modules/ajv/dist/compile/validate/keyword.js
var require_keyword = __commonJS({
  "node_modules/ajv/dist/compile/validate/keyword.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateKeywordUsage = exports.validSchemaType = exports.funcKeywordCode = exports.macroKeywordCode = void 0;
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var code_1 = require_code2();
    var errors_1 = require_errors();
    function macroKeywordCode(cxt, def) {
      const { gen, keyword, schema, parentSchema, it } = cxt;
      const macroSchema = def.macro.call(it.self, schema, parentSchema, it);
      const schemaRef = useKeyword(gen, keyword, macroSchema);
      if (it.opts.validateSchema !== false)
        it.self.validateSchema(macroSchema, true);
      const valid = gen.name("valid");
      cxt.subschema({
        schema: macroSchema,
        schemaPath: codegen_1.nil,
        errSchemaPath: `${it.errSchemaPath}/${keyword}`,
        topSchemaRef: schemaRef,
        compositeRule: true
      }, valid);
      cxt.pass(valid, () => cxt.error(true));
    }
    exports.macroKeywordCode = macroKeywordCode;
    function funcKeywordCode(cxt, def) {
      var _a;
      const { gen, keyword, schema, parentSchema, $data, it } = cxt;
      checkAsyncKeyword(it, def);
      const validate = !$data && def.compile ? def.compile.call(it.self, schema, parentSchema, it) : def.validate;
      const validateRef = useKeyword(gen, keyword, validate);
      const valid = gen.let("valid");
      cxt.block$data(valid, validateKeyword);
      cxt.ok((_a = def.valid) !== null && _a !== void 0 ? _a : valid);
      function validateKeyword() {
        if (def.errors === false) {
          assignValid();
          if (def.modifying)
            modifyData(cxt);
          reportErrs(() => cxt.error());
        } else {
          const ruleErrs = def.async ? validateAsync() : validateSync();
          if (def.modifying)
            modifyData(cxt);
          reportErrs(() => addErrs(cxt, ruleErrs));
        }
      }
      function validateAsync() {
        const ruleErrs = gen.let("ruleErrs", null);
        gen.try(() => assignValid((0, codegen_1._)`await `), (e) => gen.assign(valid, false).if((0, codegen_1._)`${e} instanceof ${it.ValidationError}`, () => gen.assign(ruleErrs, (0, codegen_1._)`${e}.errors`), () => gen.throw(e)));
        return ruleErrs;
      }
      function validateSync() {
        const validateErrs = (0, codegen_1._)`${validateRef}.errors`;
        gen.assign(validateErrs, null);
        assignValid(codegen_1.nil);
        return validateErrs;
      }
      function assignValid(_await = def.async ? (0, codegen_1._)`await ` : codegen_1.nil) {
        const passCxt = it.opts.passContext ? names_1.default.this : names_1.default.self;
        const passSchema = !("compile" in def && !$data || def.schema === false);
        gen.assign(valid, (0, codegen_1._)`${_await}${(0, code_1.callValidateCode)(cxt, validateRef, passCxt, passSchema)}`, def.modifying);
      }
      function reportErrs(errors) {
        var _a2;
        gen.if((0, codegen_1.not)((_a2 = def.valid) !== null && _a2 !== void 0 ? _a2 : valid), errors);
      }
    }
    exports.funcKeywordCode = funcKeywordCode;
    function modifyData(cxt) {
      const { gen, data, it } = cxt;
      gen.if(it.parentData, () => gen.assign(data, (0, codegen_1._)`${it.parentData}[${it.parentDataProperty}]`));
    }
    function addErrs(cxt, errs) {
      const { gen } = cxt;
      gen.if((0, codegen_1._)`Array.isArray(${errs})`, () => {
        gen.assign(names_1.default.vErrors, (0, codegen_1._)`${names_1.default.vErrors} === null ? ${errs} : ${names_1.default.vErrors}.concat(${errs})`).assign(names_1.default.errors, (0, codegen_1._)`${names_1.default.vErrors}.length`);
        (0, errors_1.extendErrors)(cxt);
      }, () => cxt.error());
    }
    function checkAsyncKeyword({ schemaEnv }, def) {
      if (def.async && !schemaEnv.$async)
        throw new Error("async keyword in sync schema");
    }
    function useKeyword(gen, keyword, result) {
      if (result === void 0)
        throw new Error(`keyword "${keyword}" failed to compile`);
      return gen.scopeValue("keyword", typeof result == "function" ? { ref: result } : { ref: result, code: (0, codegen_1.stringify)(result) });
    }
    function validSchemaType(schema, schemaType, allowUndefined = false) {
      return !schemaType.length || schemaType.some((st) => st === "array" ? Array.isArray(schema) : st === "object" ? schema && typeof schema == "object" && !Array.isArray(schema) : typeof schema == st || allowUndefined && typeof schema == "undefined");
    }
    exports.validSchemaType = validSchemaType;
    function validateKeywordUsage({ schema, opts, self, errSchemaPath }, def, keyword) {
      if (Array.isArray(def.keyword) ? !def.keyword.includes(keyword) : def.keyword !== keyword) {
        throw new Error("ajv implementation error");
      }
      const deps = def.dependencies;
      if (deps === null || deps === void 0 ? void 0 : deps.some((kwd) => !Object.prototype.hasOwnProperty.call(schema, kwd))) {
        throw new Error(`parent schema must have dependencies of ${keyword}: ${deps.join(",")}`);
      }
      if (def.validateSchema) {
        const valid = def.validateSchema(schema[keyword]);
        if (!valid) {
          const msg = `keyword "${keyword}" value is invalid at path "${errSchemaPath}": ` + self.errorsText(def.validateSchema.errors);
          if (opts.validateSchema === "log")
            self.logger.error(msg);
          else
            throw new Error(msg);
        }
      }
    }
    exports.validateKeywordUsage = validateKeywordUsage;
  }
});

// node_modules/ajv/dist/compile/validate/subschema.js
var require_subschema = __commonJS({
  "node_modules/ajv/dist/compile/validate/subschema.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.extendSubschemaMode = exports.extendSubschemaData = exports.getSubschema = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    function getSubschema(it, { keyword, schemaProp, schema, schemaPath, errSchemaPath, topSchemaRef }) {
      if (keyword !== void 0 && schema !== void 0) {
        throw new Error('both "keyword" and "schema" passed, only one allowed');
      }
      if (keyword !== void 0) {
        const sch = it.schema[keyword];
        return schemaProp === void 0 ? {
          schema: sch,
          schemaPath: (0, codegen_1._)`${it.schemaPath}${(0, codegen_1.getProperty)(keyword)}`,
          errSchemaPath: `${it.errSchemaPath}/${keyword}`
        } : {
          schema: sch[schemaProp],
          schemaPath: (0, codegen_1._)`${it.schemaPath}${(0, codegen_1.getProperty)(keyword)}${(0, codegen_1.getProperty)(schemaProp)}`,
          errSchemaPath: `${it.errSchemaPath}/${keyword}/${(0, util_1.escapeFragment)(schemaProp)}`
        };
      }
      if (schema !== void 0) {
        if (schemaPath === void 0 || errSchemaPath === void 0 || topSchemaRef === void 0) {
          throw new Error('"schemaPath", "errSchemaPath" and "topSchemaRef" are required with "schema"');
        }
        return {
          schema,
          schemaPath,
          topSchemaRef,
          errSchemaPath
        };
      }
      throw new Error('either "keyword" or "schema" must be passed');
    }
    exports.getSubschema = getSubschema;
    function extendSubschemaData(subschema, it, { dataProp, dataPropType: dpType, data, dataTypes, propertyName }) {
      if (data !== void 0 && dataProp !== void 0) {
        throw new Error('both "data" and "dataProp" passed, only one allowed');
      }
      const { gen } = it;
      if (dataProp !== void 0) {
        const { errorPath, dataPathArr, opts } = it;
        const nextData = gen.let("data", (0, codegen_1._)`${it.data}${(0, codegen_1.getProperty)(dataProp)}`, true);
        dataContextProps(nextData);
        subschema.errorPath = (0, codegen_1.str)`${errorPath}${(0, util_1.getErrorPath)(dataProp, dpType, opts.jsPropertySyntax)}`;
        subschema.parentDataProperty = (0, codegen_1._)`${dataProp}`;
        subschema.dataPathArr = [...dataPathArr, subschema.parentDataProperty];
      }
      if (data !== void 0) {
        const nextData = data instanceof codegen_1.Name ? data : gen.let("data", data, true);
        dataContextProps(nextData);
        if (propertyName !== void 0)
          subschema.propertyName = propertyName;
      }
      if (dataTypes)
        subschema.dataTypes = dataTypes;
      function dataContextProps(_nextData) {
        subschema.data = _nextData;
        subschema.dataLevel = it.dataLevel + 1;
        subschema.dataTypes = [];
        it.definedProperties = /* @__PURE__ */ new Set();
        subschema.parentData = it.data;
        subschema.dataNames = [...it.dataNames, _nextData];
      }
    }
    exports.extendSubschemaData = extendSubschemaData;
    function extendSubschemaMode(subschema, { jtdDiscriminator, jtdMetadata, compositeRule, createErrors, allErrors }) {
      if (compositeRule !== void 0)
        subschema.compositeRule = compositeRule;
      if (createErrors !== void 0)
        subschema.createErrors = createErrors;
      if (allErrors !== void 0)
        subschema.allErrors = allErrors;
      subschema.jtdDiscriminator = jtdDiscriminator;
      subschema.jtdMetadata = jtdMetadata;
    }
    exports.extendSubschemaMode = extendSubschemaMode;
  }
});

// node_modules/fast-deep-equal/index.js
var require_fast_deep_equal = __commonJS({
  "node_modules/fast-deep-equal/index.js"(exports, module) {
    "use strict";
    module.exports = function equal(a, b) {
      if (a === b) return true;
      if (a && b && typeof a == "object" && typeof b == "object") {
        if (a.constructor !== b.constructor) return false;
        var length, i, keys;
        if (Array.isArray(a)) {
          length = a.length;
          if (length != b.length) return false;
          for (i = length; i-- !== 0; )
            if (!equal(a[i], b[i])) return false;
          return true;
        }
        if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
        if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b.valueOf();
        if (a.toString !== Object.prototype.toString) return a.toString() === b.toString();
        keys = Object.keys(a);
        length = keys.length;
        if (length !== Object.keys(b).length) return false;
        for (i = length; i-- !== 0; )
          if (!Object.prototype.hasOwnProperty.call(b, keys[i])) return false;
        for (i = length; i-- !== 0; ) {
          var key = keys[i];
          if (!equal(a[key], b[key])) return false;
        }
        return true;
      }
      return a !== a && b !== b;
    };
  }
});

// node_modules/json-schema-traverse/index.js
var require_json_schema_traverse = __commonJS({
  "node_modules/json-schema-traverse/index.js"(exports, module) {
    "use strict";
    var traverse = module.exports = function(schema, opts, cb) {
      if (typeof opts == "function") {
        cb = opts;
        opts = {};
      }
      cb = opts.cb || cb;
      var pre = typeof cb == "function" ? cb : cb.pre || function() {
      };
      var post = cb.post || function() {
      };
      _traverse(opts, pre, post, schema, "", schema);
    };
    traverse.keywords = {
      additionalItems: true,
      items: true,
      contains: true,
      additionalProperties: true,
      propertyNames: true,
      not: true,
      if: true,
      then: true,
      else: true
    };
    traverse.arrayKeywords = {
      items: true,
      allOf: true,
      anyOf: true,
      oneOf: true
    };
    traverse.propsKeywords = {
      $defs: true,
      definitions: true,
      properties: true,
      patternProperties: true,
      dependencies: true
    };
    traverse.skipKeywords = {
      default: true,
      enum: true,
      const: true,
      required: true,
      maximum: true,
      minimum: true,
      exclusiveMaximum: true,
      exclusiveMinimum: true,
      multipleOf: true,
      maxLength: true,
      minLength: true,
      pattern: true,
      format: true,
      maxItems: true,
      minItems: true,
      uniqueItems: true,
      maxProperties: true,
      minProperties: true
    };
    function _traverse(opts, pre, post, schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
      if (schema && typeof schema == "object" && !Array.isArray(schema)) {
        pre(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
        for (var key in schema) {
          var sch = schema[key];
          if (Array.isArray(sch)) {
            if (key in traverse.arrayKeywords) {
              for (var i = 0; i < sch.length; i++)
                _traverse(opts, pre, post, sch[i], jsonPtr + "/" + key + "/" + i, rootSchema, jsonPtr, key, schema, i);
            }
          } else if (key in traverse.propsKeywords) {
            if (sch && typeof sch == "object") {
              for (var prop in sch)
                _traverse(opts, pre, post, sch[prop], jsonPtr + "/" + key + "/" + escapeJsonPtr(prop), rootSchema, jsonPtr, key, schema, prop);
            }
          } else if (key in traverse.keywords || opts.allKeys && !(key in traverse.skipKeywords)) {
            _traverse(opts, pre, post, sch, jsonPtr + "/" + key, rootSchema, jsonPtr, key, schema);
          }
        }
        post(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
      }
    }
    function escapeJsonPtr(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
  }
});

// node_modules/ajv/dist/compile/resolve.js
var require_resolve = __commonJS({
  "node_modules/ajv/dist/compile/resolve.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getSchemaRefs = exports.resolveUrl = exports.normalizeId = exports._getFullPath = exports.getFullPath = exports.inlineRef = void 0;
    var util_1 = require_util();
    var equal = require_fast_deep_equal();
    var traverse = require_json_schema_traverse();
    var SIMPLE_INLINED = /* @__PURE__ */ new Set([
      "type",
      "format",
      "pattern",
      "maxLength",
      "minLength",
      "maxProperties",
      "minProperties",
      "maxItems",
      "minItems",
      "maximum",
      "minimum",
      "uniqueItems",
      "multipleOf",
      "required",
      "enum",
      "const"
    ]);
    function inlineRef(schema, limit = true) {
      if (typeof schema == "boolean")
        return true;
      if (limit === true)
        return !hasRef(schema);
      if (!limit)
        return false;
      return countKeys(schema) <= limit;
    }
    exports.inlineRef = inlineRef;
    var REF_KEYWORDS = /* @__PURE__ */ new Set([
      "$ref",
      "$recursiveRef",
      "$recursiveAnchor",
      "$dynamicRef",
      "$dynamicAnchor"
    ]);
    function hasRef(schema) {
      for (const key in schema) {
        if (REF_KEYWORDS.has(key))
          return true;
        const sch = schema[key];
        if (Array.isArray(sch) && sch.some(hasRef))
          return true;
        if (typeof sch == "object" && hasRef(sch))
          return true;
      }
      return false;
    }
    function countKeys(schema) {
      let count = 0;
      for (const key in schema) {
        if (key === "$ref")
          return Infinity;
        count++;
        if (SIMPLE_INLINED.has(key))
          continue;
        if (typeof schema[key] == "object") {
          (0, util_1.eachItem)(schema[key], (sch) => count += countKeys(sch));
        }
        if (count === Infinity)
          return Infinity;
      }
      return count;
    }
    function getFullPath(resolver, id = "", normalize) {
      if (normalize !== false)
        id = normalizeId(id);
      const p = resolver.parse(id);
      return _getFullPath(resolver, p);
    }
    exports.getFullPath = getFullPath;
    function _getFullPath(resolver, p) {
      const serialized = resolver.serialize(p);
      return serialized.split("#")[0] + "#";
    }
    exports._getFullPath = _getFullPath;
    var TRAILING_SLASH_HASH = /#\/?$/;
    function normalizeId(id) {
      return id ? id.replace(TRAILING_SLASH_HASH, "") : "";
    }
    exports.normalizeId = normalizeId;
    function resolveUrl(resolver, baseId, id) {
      id = normalizeId(id);
      return resolver.resolve(baseId, id);
    }
    exports.resolveUrl = resolveUrl;
    var ANCHOR = /^[a-z_][-a-z0-9._]*$/i;
    function getSchemaRefs(schema, baseId) {
      if (typeof schema == "boolean")
        return {};
      const { schemaId, uriResolver } = this.opts;
      const schId = normalizeId(schema[schemaId] || baseId);
      const baseIds = { "": schId };
      const pathPrefix = getFullPath(uriResolver, schId, false);
      const localRefs = {};
      const schemaRefs = /* @__PURE__ */ new Set();
      traverse(schema, { allKeys: true }, (sch, jsonPtr, _, parentJsonPtr) => {
        if (parentJsonPtr === void 0)
          return;
        const fullPath = pathPrefix + jsonPtr;
        let innerBaseId = baseIds[parentJsonPtr];
        if (typeof sch[schemaId] == "string")
          innerBaseId = addRef.call(this, sch[schemaId]);
        addAnchor.call(this, sch.$anchor);
        addAnchor.call(this, sch.$dynamicAnchor);
        baseIds[jsonPtr] = innerBaseId;
        function addRef(ref) {
          const _resolve = this.opts.uriResolver.resolve;
          ref = normalizeId(innerBaseId ? _resolve(innerBaseId, ref) : ref);
          if (schemaRefs.has(ref))
            throw ambiguos(ref);
          schemaRefs.add(ref);
          let schOrRef = this.refs[ref];
          if (typeof schOrRef == "string")
            schOrRef = this.refs[schOrRef];
          if (typeof schOrRef == "object") {
            checkAmbiguosRef(sch, schOrRef.schema, ref);
          } else if (ref !== normalizeId(fullPath)) {
            if (ref[0] === "#") {
              checkAmbiguosRef(sch, localRefs[ref], ref);
              localRefs[ref] = sch;
            } else {
              this.refs[ref] = fullPath;
            }
          }
          return ref;
        }
        function addAnchor(anchor) {
          if (typeof anchor == "string") {
            if (!ANCHOR.test(anchor))
              throw new Error(`invalid anchor "${anchor}"`);
            addRef.call(this, `#${anchor}`);
          }
        }
      });
      return localRefs;
      function checkAmbiguosRef(sch1, sch2, ref) {
        if (sch2 !== void 0 && !equal(sch1, sch2))
          throw ambiguos(ref);
      }
      function ambiguos(ref) {
        return new Error(`reference "${ref}" resolves to more than one schema`);
      }
    }
    exports.getSchemaRefs = getSchemaRefs;
  }
});

// node_modules/ajv/dist/compile/validate/index.js
var require_validate = __commonJS({
  "node_modules/ajv/dist/compile/validate/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getData = exports.KeywordCxt = exports.validateFunctionCode = void 0;
    var boolSchema_1 = require_boolSchema();
    var dataType_1 = require_dataType();
    var applicability_1 = require_applicability();
    var dataType_2 = require_dataType();
    var defaults_1 = require_defaults();
    var keyword_1 = require_keyword();
    var subschema_1 = require_subschema();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var resolve_1 = require_resolve();
    var util_1 = require_util();
    var errors_1 = require_errors();
    function validateFunctionCode(it) {
      if (isSchemaObj(it)) {
        checkKeywords(it);
        if (schemaCxtHasRules(it)) {
          topSchemaObjCode(it);
          return;
        }
      }
      validateFunction(it, () => (0, boolSchema_1.topBoolOrEmptySchema)(it));
    }
    exports.validateFunctionCode = validateFunctionCode;
    function validateFunction({ gen, validateName, schema, schemaEnv, opts }, body) {
      if (opts.code.es5) {
        gen.func(validateName, (0, codegen_1._)`${names_1.default.data}, ${names_1.default.valCxt}`, schemaEnv.$async, () => {
          gen.code((0, codegen_1._)`"use strict"; ${funcSourceUrl(schema, opts)}`);
          destructureValCxtES5(gen, opts);
          gen.code(body);
        });
      } else {
        gen.func(validateName, (0, codegen_1._)`${names_1.default.data}, ${destructureValCxt(opts)}`, schemaEnv.$async, () => gen.code(funcSourceUrl(schema, opts)).code(body));
      }
    }
    function destructureValCxt(opts) {
      return (0, codegen_1._)`{${names_1.default.instancePath}="", ${names_1.default.parentData}, ${names_1.default.parentDataProperty}, ${names_1.default.rootData}=${names_1.default.data}${opts.dynamicRef ? (0, codegen_1._)`, ${names_1.default.dynamicAnchors}={}` : codegen_1.nil}}={}`;
    }
    function destructureValCxtES5(gen, opts) {
      gen.if(names_1.default.valCxt, () => {
        gen.var(names_1.default.instancePath, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.instancePath}`);
        gen.var(names_1.default.parentData, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.parentData}`);
        gen.var(names_1.default.parentDataProperty, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.parentDataProperty}`);
        gen.var(names_1.default.rootData, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.rootData}`);
        if (opts.dynamicRef)
          gen.var(names_1.default.dynamicAnchors, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.dynamicAnchors}`);
      }, () => {
        gen.var(names_1.default.instancePath, (0, codegen_1._)`""`);
        gen.var(names_1.default.parentData, (0, codegen_1._)`undefined`);
        gen.var(names_1.default.parentDataProperty, (0, codegen_1._)`undefined`);
        gen.var(names_1.default.rootData, names_1.default.data);
        if (opts.dynamicRef)
          gen.var(names_1.default.dynamicAnchors, (0, codegen_1._)`{}`);
      });
    }
    function topSchemaObjCode(it) {
      const { schema, opts, gen } = it;
      validateFunction(it, () => {
        if (opts.$comment && schema.$comment)
          commentKeyword(it);
        checkNoDefault(it);
        gen.let(names_1.default.vErrors, null);
        gen.let(names_1.default.errors, 0);
        if (opts.unevaluated)
          resetEvaluated(it);
        typeAndKeywords(it);
        returnResults(it);
      });
      return;
    }
    function resetEvaluated(it) {
      const { gen, validateName } = it;
      it.evaluated = gen.const("evaluated", (0, codegen_1._)`${validateName}.evaluated`);
      gen.if((0, codegen_1._)`${it.evaluated}.dynamicProps`, () => gen.assign((0, codegen_1._)`${it.evaluated}.props`, (0, codegen_1._)`undefined`));
      gen.if((0, codegen_1._)`${it.evaluated}.dynamicItems`, () => gen.assign((0, codegen_1._)`${it.evaluated}.items`, (0, codegen_1._)`undefined`));
    }
    function funcSourceUrl(schema, opts) {
      const schId = typeof schema == "object" && schema[opts.schemaId];
      return schId && (opts.code.source || opts.code.process) ? (0, codegen_1._)`/*# sourceURL=${schId} */` : codegen_1.nil;
    }
    function subschemaCode(it, valid) {
      if (isSchemaObj(it)) {
        checkKeywords(it);
        if (schemaCxtHasRules(it)) {
          subSchemaObjCode(it, valid);
          return;
        }
      }
      (0, boolSchema_1.boolOrEmptySchema)(it, valid);
    }
    function schemaCxtHasRules({ schema, self }) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (self.RULES.all[key])
          return true;
      return false;
    }
    function isSchemaObj(it) {
      return typeof it.schema != "boolean";
    }
    function subSchemaObjCode(it, valid) {
      const { schema, gen, opts } = it;
      if (opts.$comment && schema.$comment)
        commentKeyword(it);
      updateContext(it);
      checkAsyncSchema(it);
      const errsCount = gen.const("_errs", names_1.default.errors);
      typeAndKeywords(it, errsCount);
      gen.var(valid, (0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
    }
    function checkKeywords(it) {
      (0, util_1.checkUnknownRules)(it);
      checkRefsAndKeywords(it);
    }
    function typeAndKeywords(it, errsCount) {
      if (it.opts.jtd)
        return schemaKeywords(it, [], false, errsCount);
      const types = (0, dataType_1.getSchemaTypes)(it.schema);
      const checkedTypes = (0, dataType_1.coerceAndCheckDataType)(it, types);
      schemaKeywords(it, types, !checkedTypes, errsCount);
    }
    function checkRefsAndKeywords(it) {
      const { schema, errSchemaPath, opts, self } = it;
      if (schema.$ref && opts.ignoreKeywordsWithRef && (0, util_1.schemaHasRulesButRef)(schema, self.RULES)) {
        self.logger.warn(`$ref: keywords ignored in schema at path "${errSchemaPath}"`);
      }
    }
    function checkNoDefault(it) {
      const { schema, opts } = it;
      if (schema.default !== void 0 && opts.useDefaults && opts.strictSchema) {
        (0, util_1.checkStrictMode)(it, "default is ignored in the schema root");
      }
    }
    function updateContext(it) {
      const schId = it.schema[it.opts.schemaId];
      if (schId)
        it.baseId = (0, resolve_1.resolveUrl)(it.opts.uriResolver, it.baseId, schId);
    }
    function checkAsyncSchema(it) {
      if (it.schema.$async && !it.schemaEnv.$async)
        throw new Error("async schema in sync schema");
    }
    function commentKeyword({ gen, schemaEnv, schema, errSchemaPath, opts }) {
      const msg = schema.$comment;
      if (opts.$comment === true) {
        gen.code((0, codegen_1._)`${names_1.default.self}.logger.log(${msg})`);
      } else if (typeof opts.$comment == "function") {
        const schemaPath = (0, codegen_1.str)`${errSchemaPath}/$comment`;
        const rootName = gen.scopeValue("root", { ref: schemaEnv.root });
        gen.code((0, codegen_1._)`${names_1.default.self}.opts.$comment(${msg}, ${schemaPath}, ${rootName}.schema)`);
      }
    }
    function returnResults(it) {
      const { gen, schemaEnv, validateName, ValidationError, opts } = it;
      if (schemaEnv.$async) {
        gen.if((0, codegen_1._)`${names_1.default.errors} === 0`, () => gen.return(names_1.default.data), () => gen.throw((0, codegen_1._)`new ${ValidationError}(${names_1.default.vErrors})`));
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, names_1.default.vErrors);
        if (opts.unevaluated)
          assignEvaluated(it);
        gen.return((0, codegen_1._)`${names_1.default.errors} === 0`);
      }
    }
    function assignEvaluated({ gen, evaluated, props, items }) {
      if (props instanceof codegen_1.Name)
        gen.assign((0, codegen_1._)`${evaluated}.props`, props);
      if (items instanceof codegen_1.Name)
        gen.assign((0, codegen_1._)`${evaluated}.items`, items);
    }
    function schemaKeywords(it, types, typeErrors, errsCount) {
      const { gen, schema, data, allErrors, opts, self } = it;
      const { RULES } = self;
      if (schema.$ref && (opts.ignoreKeywordsWithRef || !(0, util_1.schemaHasRulesButRef)(schema, RULES))) {
        gen.block(() => keywordCode(it, "$ref", RULES.all.$ref.definition));
        return;
      }
      if (!opts.jtd)
        checkStrictTypes(it, types);
      gen.block(() => {
        for (const group of RULES.rules)
          groupKeywords(group);
        groupKeywords(RULES.post);
      });
      function groupKeywords(group) {
        if (!(0, applicability_1.shouldUseGroup)(schema, group))
          return;
        if (group.type) {
          gen.if((0, dataType_2.checkDataType)(group.type, data, opts.strictNumbers));
          iterateKeywords(it, group);
          if (types.length === 1 && types[0] === group.type && typeErrors) {
            gen.else();
            (0, dataType_2.reportTypeError)(it);
          }
          gen.endIf();
        } else {
          iterateKeywords(it, group);
        }
        if (!allErrors)
          gen.if((0, codegen_1._)`${names_1.default.errors} === ${errsCount || 0}`);
      }
    }
    function iterateKeywords(it, group) {
      const { gen, schema, opts: { useDefaults } } = it;
      if (useDefaults)
        (0, defaults_1.assignDefaults)(it, group.type);
      gen.block(() => {
        for (const rule of group.rules) {
          if ((0, applicability_1.shouldUseRule)(schema, rule)) {
            keywordCode(it, rule.keyword, rule.definition, group.type);
          }
        }
      });
    }
    function checkStrictTypes(it, types) {
      if (it.schemaEnv.meta || !it.opts.strictTypes)
        return;
      checkContextTypes(it, types);
      if (!it.opts.allowUnionTypes)
        checkMultipleTypes(it, types);
      checkKeywordTypes(it, it.dataTypes);
    }
    function checkContextTypes(it, types) {
      if (!types.length)
        return;
      if (!it.dataTypes.length) {
        it.dataTypes = types;
        return;
      }
      types.forEach((t) => {
        if (!includesType(it.dataTypes, t)) {
          strictTypesError(it, `type "${t}" not allowed by context "${it.dataTypes.join(",")}"`);
        }
      });
      narrowSchemaTypes(it, types);
    }
    function checkMultipleTypes(it, ts) {
      if (ts.length > 1 && !(ts.length === 2 && ts.includes("null"))) {
        strictTypesError(it, "use allowUnionTypes to allow union type keyword");
      }
    }
    function checkKeywordTypes(it, ts) {
      const rules = it.self.RULES.all;
      for (const keyword in rules) {
        const rule = rules[keyword];
        if (typeof rule == "object" && (0, applicability_1.shouldUseRule)(it.schema, rule)) {
          const { type } = rule.definition;
          if (type.length && !type.some((t) => hasApplicableType(ts, t))) {
            strictTypesError(it, `missing type "${type.join(",")}" for keyword "${keyword}"`);
          }
        }
      }
    }
    function hasApplicableType(schTs, kwdT) {
      return schTs.includes(kwdT) || kwdT === "number" && schTs.includes("integer");
    }
    function includesType(ts, t) {
      return ts.includes(t) || t === "integer" && ts.includes("number");
    }
    function narrowSchemaTypes(it, withTypes) {
      const ts = [];
      for (const t of it.dataTypes) {
        if (includesType(withTypes, t))
          ts.push(t);
        else if (withTypes.includes("integer") && t === "number")
          ts.push("integer");
      }
      it.dataTypes = ts;
    }
    function strictTypesError(it, msg) {
      const schemaPath = it.schemaEnv.baseId + it.errSchemaPath;
      msg += ` at "${schemaPath}" (strictTypes)`;
      (0, util_1.checkStrictMode)(it, msg, it.opts.strictTypes);
    }
    var KeywordCxt = class {
      constructor(it, def, keyword) {
        (0, keyword_1.validateKeywordUsage)(it, def, keyword);
        this.gen = it.gen;
        this.allErrors = it.allErrors;
        this.keyword = keyword;
        this.data = it.data;
        this.schema = it.schema[keyword];
        this.$data = def.$data && it.opts.$data && this.schema && this.schema.$data;
        this.schemaValue = (0, util_1.schemaRefOrVal)(it, this.schema, keyword, this.$data);
        this.schemaType = def.schemaType;
        this.parentSchema = it.schema;
        this.params = {};
        this.it = it;
        this.def = def;
        if (this.$data) {
          this.schemaCode = it.gen.const("vSchema", getData(this.$data, it));
        } else {
          this.schemaCode = this.schemaValue;
          if (!(0, keyword_1.validSchemaType)(this.schema, def.schemaType, def.allowUndefined)) {
            throw new Error(`${keyword} value must be ${JSON.stringify(def.schemaType)}`);
          }
        }
        if ("code" in def ? def.trackErrors : def.errors !== false) {
          this.errsCount = it.gen.const("_errs", names_1.default.errors);
        }
      }
      result(condition, successAction, failAction) {
        this.failResult((0, codegen_1.not)(condition), successAction, failAction);
      }
      failResult(condition, successAction, failAction) {
        this.gen.if(condition);
        if (failAction)
          failAction();
        else
          this.error();
        if (successAction) {
          this.gen.else();
          successAction();
          if (this.allErrors)
            this.gen.endIf();
        } else {
          if (this.allErrors)
            this.gen.endIf();
          else
            this.gen.else();
        }
      }
      pass(condition, failAction) {
        this.failResult((0, codegen_1.not)(condition), void 0, failAction);
      }
      fail(condition) {
        if (condition === void 0) {
          this.error();
          if (!this.allErrors)
            this.gen.if(false);
          return;
        }
        this.gen.if(condition);
        this.error();
        if (this.allErrors)
          this.gen.endIf();
        else
          this.gen.else();
      }
      fail$data(condition) {
        if (!this.$data)
          return this.fail(condition);
        const { schemaCode } = this;
        this.fail((0, codegen_1._)`${schemaCode} !== undefined && (${(0, codegen_1.or)(this.invalid$data(), condition)})`);
      }
      error(append, errorParams, errorPaths) {
        if (errorParams) {
          this.setParams(errorParams);
          this._error(append, errorPaths);
          this.setParams({});
          return;
        }
        this._error(append, errorPaths);
      }
      _error(append, errorPaths) {
        ;
        (append ? errors_1.reportExtraError : errors_1.reportError)(this, this.def.error, errorPaths);
      }
      $dataError() {
        (0, errors_1.reportError)(this, this.def.$dataError || errors_1.keyword$DataError);
      }
      reset() {
        if (this.errsCount === void 0)
          throw new Error('add "trackErrors" to keyword definition');
        (0, errors_1.resetErrorsCount)(this.gen, this.errsCount);
      }
      ok(cond) {
        if (!this.allErrors)
          this.gen.if(cond);
      }
      setParams(obj, assign) {
        if (assign)
          Object.assign(this.params, obj);
        else
          this.params = obj;
      }
      block$data(valid, codeBlock, $dataValid = codegen_1.nil) {
        this.gen.block(() => {
          this.check$data(valid, $dataValid);
          codeBlock();
        });
      }
      check$data(valid = codegen_1.nil, $dataValid = codegen_1.nil) {
        if (!this.$data)
          return;
        const { gen, schemaCode, schemaType, def } = this;
        gen.if((0, codegen_1.or)((0, codegen_1._)`${schemaCode} === undefined`, $dataValid));
        if (valid !== codegen_1.nil)
          gen.assign(valid, true);
        if (schemaType.length || def.validateSchema) {
          gen.elseIf(this.invalid$data());
          this.$dataError();
          if (valid !== codegen_1.nil)
            gen.assign(valid, false);
        }
        gen.else();
      }
      invalid$data() {
        const { gen, schemaCode, schemaType, def, it } = this;
        return (0, codegen_1.or)(wrong$DataType(), invalid$DataSchema());
        function wrong$DataType() {
          if (schemaType.length) {
            if (!(schemaCode instanceof codegen_1.Name))
              throw new Error("ajv implementation error");
            const st = Array.isArray(schemaType) ? schemaType : [schemaType];
            return (0, codegen_1._)`${(0, dataType_2.checkDataTypes)(st, schemaCode, it.opts.strictNumbers, dataType_2.DataType.Wrong)}`;
          }
          return codegen_1.nil;
        }
        function invalid$DataSchema() {
          if (def.validateSchema) {
            const validateSchemaRef = gen.scopeValue("validate$data", { ref: def.validateSchema });
            return (0, codegen_1._)`!${validateSchemaRef}(${schemaCode})`;
          }
          return codegen_1.nil;
        }
      }
      subschema(appl, valid) {
        const subschema = (0, subschema_1.getSubschema)(this.it, appl);
        (0, subschema_1.extendSubschemaData)(subschema, this.it, appl);
        (0, subschema_1.extendSubschemaMode)(subschema, appl);
        const nextContext = { ...this.it, ...subschema, items: void 0, props: void 0 };
        subschemaCode(nextContext, valid);
        return nextContext;
      }
      mergeEvaluated(schemaCxt, toName) {
        const { it, gen } = this;
        if (!it.opts.unevaluated)
          return;
        if (it.props !== true && schemaCxt.props !== void 0) {
          it.props = util_1.mergeEvaluated.props(gen, schemaCxt.props, it.props, toName);
        }
        if (it.items !== true && schemaCxt.items !== void 0) {
          it.items = util_1.mergeEvaluated.items(gen, schemaCxt.items, it.items, toName);
        }
      }
      mergeValidEvaluated(schemaCxt, valid) {
        const { it, gen } = this;
        if (it.opts.unevaluated && (it.props !== true || it.items !== true)) {
          gen.if(valid, () => this.mergeEvaluated(schemaCxt, codegen_1.Name));
          return true;
        }
      }
    };
    exports.KeywordCxt = KeywordCxt;
    function keywordCode(it, keyword, def, ruleType) {
      const cxt = new KeywordCxt(it, def, keyword);
      if ("code" in def) {
        def.code(cxt, ruleType);
      } else if (cxt.$data && def.validate) {
        (0, keyword_1.funcKeywordCode)(cxt, def);
      } else if ("macro" in def) {
        (0, keyword_1.macroKeywordCode)(cxt, def);
      } else if (def.compile || def.validate) {
        (0, keyword_1.funcKeywordCode)(cxt, def);
      }
    }
    var JSON_POINTER = /^\/(?:[^~]|~0|~1)*$/;
    var RELATIVE_JSON_POINTER = /^([0-9]+)(#|\/(?:[^~]|~0|~1)*)?$/;
    function getData($data, { dataLevel, dataNames, dataPathArr }) {
      let jsonPointer;
      let data;
      if ($data === "")
        return names_1.default.rootData;
      if ($data[0] === "/") {
        if (!JSON_POINTER.test($data))
          throw new Error(`Invalid JSON-pointer: ${$data}`);
        jsonPointer = $data;
        data = names_1.default.rootData;
      } else {
        const matches = RELATIVE_JSON_POINTER.exec($data);
        if (!matches)
          throw new Error(`Invalid JSON-pointer: ${$data}`);
        const up = +matches[1];
        jsonPointer = matches[2];
        if (jsonPointer === "#") {
          if (up >= dataLevel)
            throw new Error(errorMsg("property/index", up));
          return dataPathArr[dataLevel - up];
        }
        if (up > dataLevel)
          throw new Error(errorMsg("data", up));
        data = dataNames[dataLevel - up];
        if (!jsonPointer)
          return data;
      }
      let expr = data;
      const segments = jsonPointer.split("/");
      for (const segment of segments) {
        if (segment) {
          data = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)((0, util_1.unescapeJsonPointer)(segment))}`;
          expr = (0, codegen_1._)`${expr} && ${data}`;
        }
      }
      return expr;
      function errorMsg(pointerType, up) {
        return `Cannot access ${pointerType} ${up} levels up, current level is ${dataLevel}`;
      }
    }
    exports.getData = getData;
  }
});

// node_modules/ajv/dist/runtime/validation_error.js
var require_validation_error = __commonJS({
  "node_modules/ajv/dist/runtime/validation_error.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var ValidationError = class extends Error {
      constructor(errors) {
        super("validation failed");
        this.errors = errors;
        this.ajv = this.validation = true;
      }
    };
    exports.default = ValidationError;
  }
});

// node_modules/ajv/dist/compile/ref_error.js
var require_ref_error = __commonJS({
  "node_modules/ajv/dist/compile/ref_error.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var resolve_1 = require_resolve();
    var MissingRefError = class extends Error {
      constructor(resolver, baseId, ref, msg) {
        super(msg || `can't resolve reference ${ref} from id ${baseId}`);
        this.missingRef = (0, resolve_1.resolveUrl)(resolver, baseId, ref);
        this.missingSchema = (0, resolve_1.normalizeId)((0, resolve_1.getFullPath)(resolver, this.missingRef));
      }
    };
    exports.default = MissingRefError;
  }
});

// node_modules/ajv/dist/compile/index.js
var require_compile = __commonJS({
  "node_modules/ajv/dist/compile/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.resolveSchema = exports.getCompilingSchema = exports.resolveRef = exports.compileSchema = exports.SchemaEnv = void 0;
    var codegen_1 = require_codegen();
    var validation_error_1 = require_validation_error();
    var names_1 = require_names();
    var resolve_1 = require_resolve();
    var util_1 = require_util();
    var validate_1 = require_validate();
    var SchemaEnv = class {
      constructor(env) {
        var _a;
        this.refs = {};
        this.dynamicAnchors = {};
        let schema;
        if (typeof env.schema == "object")
          schema = env.schema;
        this.schema = env.schema;
        this.schemaId = env.schemaId;
        this.root = env.root || this;
        this.baseId = (_a = env.baseId) !== null && _a !== void 0 ? _a : (0, resolve_1.normalizeId)(schema === null || schema === void 0 ? void 0 : schema[env.schemaId || "$id"]);
        this.schemaPath = env.schemaPath;
        this.localRefs = env.localRefs;
        this.meta = env.meta;
        this.$async = schema === null || schema === void 0 ? void 0 : schema.$async;
        this.refs = {};
      }
    };
    exports.SchemaEnv = SchemaEnv;
    function compileSchema(sch) {
      const _sch = getCompilingSchema.call(this, sch);
      if (_sch)
        return _sch;
      const rootId = (0, resolve_1.getFullPath)(this.opts.uriResolver, sch.root.baseId);
      const { es5, lines } = this.opts.code;
      const { ownProperties } = this.opts;
      const gen = new codegen_1.CodeGen(this.scope, { es5, lines, ownProperties });
      let _ValidationError;
      if (sch.$async) {
        _ValidationError = gen.scopeValue("Error", {
          ref: validation_error_1.default,
          code: (0, codegen_1._)`require("ajv/dist/runtime/validation_error").default`
        });
      }
      const validateName = gen.scopeName("validate");
      sch.validateName = validateName;
      const schemaCxt = {
        gen,
        allErrors: this.opts.allErrors,
        data: names_1.default.data,
        parentData: names_1.default.parentData,
        parentDataProperty: names_1.default.parentDataProperty,
        dataNames: [names_1.default.data],
        dataPathArr: [codegen_1.nil],
        // TODO can its length be used as dataLevel if nil is removed?
        dataLevel: 0,
        dataTypes: [],
        definedProperties: /* @__PURE__ */ new Set(),
        topSchemaRef: gen.scopeValue("schema", this.opts.code.source === true ? { ref: sch.schema, code: (0, codegen_1.stringify)(sch.schema) } : { ref: sch.schema }),
        validateName,
        ValidationError: _ValidationError,
        schema: sch.schema,
        schemaEnv: sch,
        rootId,
        baseId: sch.baseId || rootId,
        schemaPath: codegen_1.nil,
        errSchemaPath: sch.schemaPath || (this.opts.jtd ? "" : "#"),
        errorPath: (0, codegen_1._)`""`,
        opts: this.opts,
        self: this
      };
      let sourceCode;
      try {
        this._compilations.add(sch);
        (0, validate_1.validateFunctionCode)(schemaCxt);
        gen.optimize(this.opts.code.optimize);
        const validateCode = gen.toString();
        sourceCode = `${gen.scopeRefs(names_1.default.scope)}return ${validateCode}`;
        if (this.opts.code.process)
          sourceCode = this.opts.code.process(sourceCode, sch);
        const makeValidate = new Function(`${names_1.default.self}`, `${names_1.default.scope}`, sourceCode);
        const validate = makeValidate(this, this.scope.get());
        this.scope.value(validateName, { ref: validate });
        validate.errors = null;
        validate.schema = sch.schema;
        validate.schemaEnv = sch;
        if (sch.$async)
          validate.$async = true;
        if (this.opts.code.source === true) {
          validate.source = { validateName, validateCode, scopeValues: gen._values };
        }
        if (this.opts.unevaluated) {
          const { props, items } = schemaCxt;
          validate.evaluated = {
            props: props instanceof codegen_1.Name ? void 0 : props,
            items: items instanceof codegen_1.Name ? void 0 : items,
            dynamicProps: props instanceof codegen_1.Name,
            dynamicItems: items instanceof codegen_1.Name
          };
          if (validate.source)
            validate.source.evaluated = (0, codegen_1.stringify)(validate.evaluated);
        }
        sch.validate = validate;
        return sch;
      } catch (e) {
        delete sch.validate;
        delete sch.validateName;
        if (sourceCode)
          this.logger.error("Error compiling schema, function code:", sourceCode);
        throw e;
      } finally {
        this._compilations.delete(sch);
      }
    }
    exports.compileSchema = compileSchema;
    function resolveRef(root, baseId, ref) {
      var _a;
      ref = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, ref);
      const schOrFunc = root.refs[ref];
      if (schOrFunc)
        return schOrFunc;
      let _sch = resolve.call(this, root, ref);
      if (_sch === void 0) {
        const schema = (_a = root.localRefs) === null || _a === void 0 ? void 0 : _a[ref];
        const { schemaId } = this.opts;
        if (schema)
          _sch = new SchemaEnv({ schema, schemaId, root, baseId });
      }
      if (_sch === void 0)
        return;
      return root.refs[ref] = inlineOrCompile.call(this, _sch);
    }
    exports.resolveRef = resolveRef;
    function inlineOrCompile(sch) {
      if ((0, resolve_1.inlineRef)(sch.schema, this.opts.inlineRefs))
        return sch.schema;
      return sch.validate ? sch : compileSchema.call(this, sch);
    }
    function getCompilingSchema(schEnv) {
      for (const sch of this._compilations) {
        if (sameSchemaEnv(sch, schEnv))
          return sch;
      }
    }
    exports.getCompilingSchema = getCompilingSchema;
    function sameSchemaEnv(s1, s2) {
      return s1.schema === s2.schema && s1.root === s2.root && s1.baseId === s2.baseId;
    }
    function resolve(root, ref) {
      let sch;
      while (typeof (sch = this.refs[ref]) == "string")
        ref = sch;
      return sch || this.schemas[ref] || resolveSchema.call(this, root, ref);
    }
    function resolveSchema(root, ref) {
      const p = this.opts.uriResolver.parse(ref);
      const refPath = (0, resolve_1._getFullPath)(this.opts.uriResolver, p);
      let baseId = (0, resolve_1.getFullPath)(this.opts.uriResolver, root.baseId, void 0);
      if (Object.keys(root.schema).length > 0 && refPath === baseId) {
        return getJsonPointer.call(this, p, root);
      }
      const id = (0, resolve_1.normalizeId)(refPath);
      const schOrRef = this.refs[id] || this.schemas[id];
      if (typeof schOrRef == "string") {
        const sch = resolveSchema.call(this, root, schOrRef);
        if (typeof (sch === null || sch === void 0 ? void 0 : sch.schema) !== "object")
          return;
        return getJsonPointer.call(this, p, sch);
      }
      if (typeof (schOrRef === null || schOrRef === void 0 ? void 0 : schOrRef.schema) !== "object")
        return;
      if (!schOrRef.validate)
        compileSchema.call(this, schOrRef);
      if (id === (0, resolve_1.normalizeId)(ref)) {
        const { schema } = schOrRef;
        const { schemaId } = this.opts;
        const schId = schema[schemaId];
        if (schId)
          baseId = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schId);
        return new SchemaEnv({ schema, schemaId, root, baseId });
      }
      return getJsonPointer.call(this, p, schOrRef);
    }
    exports.resolveSchema = resolveSchema;
    var PREVENT_SCOPE_CHANGE = /* @__PURE__ */ new Set([
      "properties",
      "patternProperties",
      "enum",
      "dependencies",
      "definitions"
    ]);
    function getJsonPointer(parsedRef, { baseId, schema, root }) {
      var _a;
      if (((_a = parsedRef.fragment) === null || _a === void 0 ? void 0 : _a[0]) !== "/")
        return;
      for (const part of parsedRef.fragment.slice(1).split("/")) {
        if (typeof schema === "boolean")
          return;
        const partSchema = schema[(0, util_1.unescapeFragment)(part)];
        if (partSchema === void 0)
          return;
        schema = partSchema;
        const schId = typeof schema === "object" && schema[this.opts.schemaId];
        if (!PREVENT_SCOPE_CHANGE.has(part) && schId) {
          baseId = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schId);
        }
      }
      let env;
      if (typeof schema != "boolean" && schema.$ref && !(0, util_1.schemaHasRulesButRef)(schema, this.RULES)) {
        const $ref = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schema.$ref);
        env = resolveSchema.call(this, root, $ref);
      }
      const { schemaId } = this.opts;
      env = env || new SchemaEnv({ schema, schemaId, root, baseId });
      if (env.schema !== env.root.schema)
        return env;
      return void 0;
    }
  }
});

// node_modules/ajv/dist/refs/data.json
var require_data = __commonJS({
  "node_modules/ajv/dist/refs/data.json"(exports, module) {
    module.exports = {
      $id: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#",
      description: "Meta-schema for $data reference (JSON AnySchema extension proposal)",
      type: "object",
      required: ["$data"],
      properties: {
        $data: {
          type: "string",
          anyOf: [{ format: "relative-json-pointer" }, { format: "json-pointer" }]
        }
      },
      additionalProperties: false
    };
  }
});

// node_modules/fast-uri/lib/utils.js
var require_utils = __commonJS({
  "node_modules/fast-uri/lib/utils.js"(exports, module) {
    "use strict";
    var isUUID = RegExp.prototype.test.bind(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu);
    var isIPv4 = RegExp.prototype.test.bind(/^(?:(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)$/u);
    var isPort = RegExp.prototype.test.bind(/^\d*$/u);
    var isHexPair = RegExp.prototype.test.bind(/^[\da-f]{2}$/iu);
    var isUnreserved = RegExp.prototype.test.bind(/^[\da-z\-._~]$/iu);
    var isPathCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:@/]$/u);
    var isQueryFragmentCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:@/?]$/u);
    var isUserinfoCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:]$/u);
    var BYTE_HEX = new Array(256);
    {
      const HEX_DIGITS = "0123456789ABCDEF";
      for (let i = 0; i < 256; i++) {
        BYTE_HEX[i] = "%" + HEX_DIGITS[i >> 4] + HEX_DIGITS[i & 15];
      }
    }
    function percentEncodeNonAscii(cp) {
      if (cp < 2048) {
        return BYTE_HEX[192 | cp >> 6] + BYTE_HEX[128 | cp & 63];
      }
      if (cp < 65536) {
        return BYTE_HEX[224 | cp >> 12] + BYTE_HEX[128 | cp >> 6 & 63] + BYTE_HEX[128 | cp & 63];
      }
      return BYTE_HEX[240 | cp >> 18] + BYTE_HEX[128 | cp >> 12 & 63] + BYTE_HEX[128 | cp >> 6 & 63] + BYTE_HEX[128 | cp & 63];
    }
    function stringArrayToHexStripped(input) {
      let acc = "";
      let code = 0;
      let i = 0;
      for (i = 0; i < input.length; i++) {
        code = input[i].charCodeAt(0);
        if (code === 48) {
          continue;
        }
        if (!(code >= 48 && code <= 57 || code >= 65 && code <= 70 || code >= 97 && code <= 102)) {
          return "";
        }
        acc += input[i];
        break;
      }
      for (i += 1; i < input.length; i++) {
        code = input[i].charCodeAt(0);
        if (!(code >= 48 && code <= 57 || code >= 65 && code <= 70 || code >= 97 && code <= 102)) {
          return "";
        }
        acc += input[i];
      }
      return acc;
    }
    var isHextet = RegExp.prototype.test.bind(/^[\dA-Fa-f]{1,4}$/);
    var isIPvFuture = RegExp.prototype.test.bind(/^[vV][\dA-Fa-f]+\.[A-Za-z\d\-._~!$&'()*+,;=:]+$/);
    var isZoneCharacter = RegExp.prototype.test.bind(/^[A-Za-z\d\-._~]$/);
    var nonSimpleDomain = RegExp.prototype.test.bind(/[^!"$&'()*+,\-.;=_`a-z{}~]/u);
    function isZoneIdentifier(zone) {
      if (zone.length === 0) return false;
      for (let i = 0; i < zone.length; i++) {
        if (isZoneCharacter(zone[i])) continue;
        if (zone[i] === "%" && i + 2 < zone.length && isHexPair(zone.slice(i + 1, i + 3))) {
          i += 2;
          continue;
        }
        return false;
      }
      return true;
    }
    function compressIPv6ZeroRun(hextets) {
      let bestStart = -1;
      let bestLength = 0;
      let runStart = -1;
      let runLength = 0;
      for (let i = 0; i < hextets.length; i++) {
        if (hextets[i] === "0") {
          if (runStart === -1) runStart = i;
          runLength++;
          if (runLength > bestLength) {
            bestLength = runLength;
            bestStart = runStart;
          }
        } else {
          runStart = -1;
          runLength = 0;
        }
      }
      if (bestLength < 2) return hextets.join(":");
      const head = hextets.slice(0, bestStart).join(":");
      const tail = hextets.slice(bestStart + bestLength).join(":");
      return head + "::" + tail;
    }
    function normalizeIPv6Address(input) {
      const compression = input.indexOf("::");
      if (compression !== -1 && input.indexOf("::", compression + 1) !== -1) return void 0;
      const left = compression === -1 ? input.split(":") : input.slice(0, compression).split(":");
      const right = compression === -1 ? [] : input.slice(compression + 2).split(":");
      if (compression !== -1) {
        if (left.length === 1 && left[0] === "") left.length = 0;
        if (right.length === 1 && right[0] === "") right.length = 0;
      }
      const parts = left.concat(right);
      let hextetCount = 0;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part === "") return void 0;
        if (part.indexOf(".") !== -1) {
          if (i !== parts.length - 1 || compression !== -1 && right.length === 0 || !isIPv4(part)) return void 0;
          hextetCount += 2;
          continue;
        }
        if (!isHextet(part)) return void 0;
        parts[i] = parseInt(part, 16).toString(16);
        hextetCount++;
      }
      if (compression === -1) {
        if (hextetCount !== 8) return void 0;
        return compressIPv6ZeroRun(parts);
      }
      if (hextetCount >= 8) return void 0;
      const expanded = parts.slice(0, left.length);
      for (let i = hextetCount; i < 8; i++) expanded.push("0");
      for (let i = left.length; i < parts.length; i++) expanded.push(parts[i]);
      return compressIPv6ZeroRun(expanded);
    }
    function normalizeIPv6(host) {
      const bracketed = host[0] === "[" && host[host.length - 1] === "]";
      const hasBracket = host[0] === "[" || host[host.length - 1] === "]";
      if (hasBracket && !bracketed) return { host, isIPV6: false, error: true };
      let input = bracketed ? host.slice(1, -1) : host;
      if (bracketed && isIPvFuture(input)) {
        input = input.toLowerCase();
        return { host: `[${input}]`, escapedHost: input, isIPV6: false, isIPVFuture: true };
      }
      if (findToken(input, ":") < 2) {
        return { host, isIPV6: false, error: bracketed };
      }
      let zoneIdentifier = "";
      const zoneSeparator = input.indexOf("%");
      if (zoneSeparator !== -1) {
        const separatorLength = input.slice(zoneSeparator, zoneSeparator + 3).toLowerCase() === "%25" ? 3 : 1;
        zoneIdentifier = input.slice(zoneSeparator + separatorLength);
        if (!isZoneIdentifier(zoneIdentifier)) return { host, isIPV6: false, error: true };
        input = input.slice(0, zoneSeparator);
      }
      const address = normalizeIPv6Address(input);
      if (address === void 0) return { host, isIPV6: false, error: true };
      return {
        host: address + (zoneIdentifier ? "%" + zoneIdentifier : ""),
        escapedHost: address + (zoneIdentifier ? "%25" + zoneIdentifier : ""),
        isIPV6: true
      };
    }
    function findToken(str, token) {
      let ind = 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === token) ind++;
      }
      return ind;
    }
    function removeDotSegments(path9) {
      let input = path9;
      const output = [];
      let nextSlash = -1;
      let len = 0;
      while (len = input.length) {
        if (len === 1) {
          if (input === ".") {
            break;
          } else if (input === "/") {
            output.push("/");
            break;
          } else {
            output.push(input);
            break;
          }
        } else if (len === 2) {
          if (input[0] === ".") {
            if (input[1] === ".") {
              break;
            } else if (input[1] === "/") {
              input = input.slice(2);
              continue;
            }
          } else if (input[0] === "/") {
            if (input[1] === "." || input[1] === "/") {
              output.push("/");
              break;
            }
          }
        } else if (len === 3) {
          if (input === "/..") {
            if (output.length !== 0) {
              output.pop();
            }
            output.push("/");
            break;
          }
        }
        if (input[0] === ".") {
          if (input[1] === ".") {
            if (input[2] === "/") {
              input = input.slice(3);
              continue;
            }
          } else if (input[1] === "/") {
            input = input.slice(2);
            continue;
          }
        } else if (input[0] === "/") {
          if (input[1] === ".") {
            if (input[2] === "/") {
              input = input.slice(2);
              continue;
            } else if (input[2] === ".") {
              if (input[3] === "/") {
                input = input.slice(3);
                if (output.length !== 0) {
                  output.pop();
                }
                continue;
              }
            }
          }
        }
        if ((nextSlash = input.indexOf("/", 1)) === -1) {
          output.push(input);
          break;
        } else {
          output.push(input.slice(0, nextSlash));
          input = input.slice(nextSlash);
        }
      }
      return output.join("");
    }
    function removeDotSegmentsRelative(path9) {
      if (path9 === "" || path9[0] === "/") {
        return removeDotSegments(path9);
      }
      const segments = path9.split("/");
      const last = segments.length - 1;
      const output = [];
      let trailingDirectory = false;
      for (let i = 0; i <= last; i++) {
        const segment = segments[i];
        if (segment === "." || segment === "..") {
          if (segment === "..") {
            if (output.length !== 0 && output[output.length - 1] !== "..") {
              output.pop();
            } else {
              output.push("..");
            }
          }
          trailingDirectory = i === last;
        } else {
          output.push(segment);
        }
      }
      if (trailingDirectory && output[output.length - 1] !== "..") {
        output.push("");
      }
      if (output.length === 0 || output[0] === "" || output[0].includes(":")) {
        output.unshift(".");
      }
      return output.join("/");
    }
    var HOST_DELIMS = { "@": "%40", "/": "%2F", "?": "%3F", "#": "%23", ":": "%3A" };
    var HOST_DELIM_RE = /[@/?#:]/g;
    var HOST_DELIM_NO_COLON_RE = /[@/?#]/g;
    function reescapeHostDelimiters(host, isIP) {
      const re = isIP ? HOST_DELIM_NO_COLON_RE : HOST_DELIM_RE;
      re.lastIndex = 0;
      return host.replace(re, (ch) => HOST_DELIMS[ch]);
    }
    function normalizePercentEncoding(input, decodeUnreserved = false) {
      if (input.indexOf("%") === -1) {
        return input;
      }
      let output = "";
      for (let i = 0; i < input.length; i++) {
        if (input[i] === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (decodeUnreserved && isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        output += input[i];
      }
      return output;
    }
    function normalizePathEncoding(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (decoded !== "." && isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        if (isPathCharacter(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += isEscapeSafe(code) ? ch : BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function serializePathEncoding(input, pathNoScheme = false) {
      let output = "";
      let firstSegment = pathNoScheme && input[0] !== "/";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        if (ch === "/") {
          firstSegment = false;
        }
        if (isPathCharacter(ch) && (ch !== ":" || !firstSegment)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function encodeComponent(input, isAllowed) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        if (isAllowed(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function encodeUserinfo(input) {
      return encodeComponent(input, isUserinfoCharacter);
    }
    function encodeQuery(input) {
      return encodeComponent(input, isQueryFragmentCharacter);
    }
    function encodeFragment(input) {
      return encodeComponent(input, isQueryFragmentCharacter);
    }
    function isEscapeSafe(cp) {
      return cp >= 48 && cp <= 57 || cp >= 65 && cp <= 90 || cp >= 97 && cp <= 122 || cp === 42 || cp === 43 || cp === 45 || cp === 46 || cp === 47 || cp === 64 || cp === 95;
    }
    function normalizeQueryFragmentEncoding(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        if (isQueryFragmentCharacter(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += isEscapeSafe(code) ? ch : BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function escapePreservingEscapes(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        if (input[i] === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        output += escape(input[i]);
      }
      return output;
    }
    function recomposeAuthority(component) {
      const uriTokens = [];
      if (component.userinfo !== void 0) {
        uriTokens.push(encodeUserinfo(component.userinfo));
        uriTokens.push("@");
      }
      if (component.host !== void 0) {
        let host = component.host;
        if (!isIPv4(host)) {
          let ipV6res = normalizeIPv6(host);
          if (ipV6res.isIPV6 !== true && ipV6res.isIPVFuture !== true) {
            host = normalizePercentEncoding(host, true);
            ipV6res = normalizeIPv6(host);
          }
          if (ipV6res.isIPV6 === true || ipV6res.isIPVFuture === true) {
            host = `[${ipV6res.escapedHost}]`;
          } else {
            host = reescapeHostDelimiters(host, false);
          }
        }
        uriTokens.push(host);
      }
      if (typeof component.port === "number" || typeof component.port === "string") {
        const port = String(component.port);
        if (!isPort(port)) {
          throw new TypeError("URI port is malformed.");
        }
        uriTokens.push(":");
        uriTokens.push(port);
      }
      return uriTokens.length ? uriTokens.join("") : void 0;
    }
    module.exports = {
      nonSimpleDomain,
      recomposeAuthority,
      reescapeHostDelimiters,
      normalizePercentEncoding,
      normalizePathEncoding,
      serializePathEncoding,
      normalizeQueryFragmentEncoding,
      encodeUserinfo,
      encodeQuery,
      encodeFragment,
      escapePreservingEscapes,
      removeDotSegments,
      removeDotSegmentsRelative,
      isIPv4,
      isUUID,
      normalizeIPv6,
      stringArrayToHexStripped
    };
  }
});

// node_modules/fast-uri/lib/schemes.js
var require_schemes = __commonJS({
  "node_modules/fast-uri/lib/schemes.js"(exports, module) {
    "use strict";
    var { isUUID } = require_utils();
    var URN_REG = /^([\da-z][\d\-a-z]{0,31}):((?:[\w!$'()*+,\-./:;=@]|%[\da-f]{2})+)$/iu;
    var supportedSchemeNames = (
      /** @type {const} */
      [
        "http",
        "https",
        "ws",
        "wss",
        "urn",
        "urn:uuid"
      ]
    );
    function isValidSchemeName(name) {
      return supportedSchemeNames.indexOf(
        /** @type {*} */
        name
      ) !== -1;
    }
    function wsIsSecure(wsComponent) {
      if (wsComponent.secure === true) {
        return true;
      } else if (wsComponent.secure === false) {
        return false;
      } else if (wsComponent.scheme) {
        return wsComponent.scheme.length === 3 && (wsComponent.scheme[0] === "w" || wsComponent.scheme[0] === "W") && (wsComponent.scheme[1] === "s" || wsComponent.scheme[1] === "S") && (wsComponent.scheme[2] === "s" || wsComponent.scheme[2] === "S");
      } else {
        return false;
      }
    }
    function httpParse(component) {
      if (!component.host) {
        component.error = component.error || "HTTP URIs must have a host.";
      }
      return component;
    }
    function httpSerialize(component) {
      const secure = String(component.scheme).toLowerCase() === "https";
      if (component.port === (secure ? 443 : 80) || component.port === "") {
        component.port = void 0;
      }
      if (!component.path) {
        component.path = "/";
      }
      return component;
    }
    function wsParse(wsComponent) {
      wsComponent.secure = wsIsSecure(wsComponent);
      wsComponent.resourceName = (wsComponent.path || "/") + (wsComponent.query ? "?" + wsComponent.query : "");
      wsComponent.path = void 0;
      wsComponent.query = void 0;
      return wsComponent;
    }
    function wsSerialize(wsComponent) {
      if (wsComponent.port === (wsIsSecure(wsComponent) ? 443 : 80) || wsComponent.port === "") {
        wsComponent.port = void 0;
      }
      if (typeof wsComponent.secure === "boolean") {
        wsComponent.scheme = wsComponent.secure ? "wss" : "ws";
        wsComponent.secure = void 0;
      }
      if (wsComponent.resourceName) {
        const queryIndex = wsComponent.resourceName.indexOf("?");
        const path9 = queryIndex === -1 ? wsComponent.resourceName : wsComponent.resourceName.slice(0, queryIndex);
        wsComponent.path = path9 && path9 !== "/" ? path9 : void 0;
        wsComponent.query = queryIndex === -1 ? void 0 : wsComponent.resourceName.slice(queryIndex + 1);
        wsComponent.resourceName = void 0;
      }
      wsComponent.fragment = void 0;
      return wsComponent;
    }
    function urnParse(urnComponent, options) {
      if (!urnComponent.path) {
        urnComponent.error = "URN can not be parsed";
        return urnComponent;
      }
      const matches = urnComponent.path.match(URN_REG);
      if (matches && matches[0] === urnComponent.path) {
        const scheme = options.scheme || urnComponent.scheme || "urn";
        urnComponent.nid = matches[1].toLowerCase();
        urnComponent.nss = matches[2];
        const urnScheme = `${scheme}:${options.nid || urnComponent.nid}`;
        const schemeHandler = getSchemeHandler(urnScheme);
        urnComponent.path = void 0;
        if (schemeHandler) {
          urnComponent = schemeHandler.parse(urnComponent, options);
        }
      } else {
        urnComponent.error = urnComponent.error || "URN can not be parsed.";
      }
      return urnComponent;
    }
    function urnSerialize(urnComponent, options) {
      if (urnComponent.nid === void 0) {
        throw new Error("URN without nid cannot be serialized");
      }
      const scheme = options.scheme || urnComponent.scheme || "urn";
      const nid = urnComponent.nid.toLowerCase();
      const urnScheme = `${scheme}:${options.nid || nid}`;
      const schemeHandler = getSchemeHandler(urnScheme);
      if (schemeHandler) {
        urnComponent = schemeHandler.serialize(urnComponent, options);
      }
      const uriComponent = urnComponent;
      const nss = urnComponent.nss;
      uriComponent.path = `${nid || options.nid}:${nss}`;
      options.skipEscape = true;
      return uriComponent;
    }
    function urnuuidParse(urnComponent, options) {
      const uuidComponent = urnComponent;
      uuidComponent.uuid = uuidComponent.nss;
      uuidComponent.nss = void 0;
      if (!options.tolerant && (!uuidComponent.uuid || !isUUID(uuidComponent.uuid))) {
        uuidComponent.error = uuidComponent.error || "UUID is not valid.";
      }
      return uuidComponent;
    }
    function urnuuidSerialize(uuidComponent) {
      const urnComponent = uuidComponent;
      urnComponent.nss = (uuidComponent.uuid || "").toLowerCase();
      return urnComponent;
    }
    var http = (
      /** @type {SchemeHandler} */
      {
        scheme: "http",
        domainHost: true,
        parse: httpParse,
        serialize: httpSerialize
      }
    );
    var https = (
      /** @type {SchemeHandler} */
      {
        scheme: "https",
        domainHost: http.domainHost,
        parse: httpParse,
        serialize: httpSerialize
      }
    );
    var ws = (
      /** @type {SchemeHandler} */
      {
        scheme: "ws",
        domainHost: true,
        parse: wsParse,
        serialize: wsSerialize
      }
    );
    var wss = (
      /** @type {SchemeHandler} */
      {
        scheme: "wss",
        domainHost: ws.domainHost,
        parse: ws.parse,
        serialize: ws.serialize
      }
    );
    var urn = (
      /** @type {SchemeHandler} */
      {
        scheme: "urn",
        parse: urnParse,
        serialize: urnSerialize,
        skipNormalize: true
      }
    );
    var urnuuid = (
      /** @type {SchemeHandler} */
      {
        scheme: "urn:uuid",
        parse: urnuuidParse,
        serialize: urnuuidSerialize,
        skipNormalize: true
      }
    );
    var SCHEMES = (
      /** @type {Record<SchemeName, SchemeHandler>} */
      {
        http,
        https,
        ws,
        wss,
        urn,
        "urn:uuid": urnuuid
      }
    );
    Object.setPrototypeOf(SCHEMES, null);
    function getSchemeHandler(scheme) {
      return scheme && (SCHEMES[
        /** @type {SchemeName} */
        scheme
      ] || SCHEMES[
        /** @type {SchemeName} */
        scheme.toLowerCase()
      ]) || void 0;
    }
    module.exports = {
      wsIsSecure,
      SCHEMES,
      isValidSchemeName,
      getSchemeHandler
    };
  }
});

// node_modules/fast-uri/index.js
var require_fast_uri = __commonJS({
  "node_modules/fast-uri/index.js"(exports, module) {
    "use strict";
    var { normalizeIPv6, removeDotSegments, removeDotSegmentsRelative, recomposeAuthority, normalizePercentEncoding, normalizePathEncoding, serializePathEncoding, normalizeQueryFragmentEncoding, encodeQuery, encodeFragment, reescapeHostDelimiters, isIPv4, nonSimpleDomain } = require_utils();
    var { SCHEMES, getSchemeHandler } = require_schemes();
    var VALID_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*$/u;
    var MALFORMED_SCHEME_ERROR = "URI scheme is malformed.";
    var MALFORMED_HOST_ERROR = "URI host is malformed.";
    var FORBIDDEN_DOMAIN_HOST_CHARACTER = /[\0-\x20"#/:<>?@[\\\]^`{|}\x7F]/u;
    function validateScheme(scheme) {
      const stringScheme = String(scheme);
      if (!VALID_SCHEME.test(stringScheme)) {
        throw new TypeError(MALFORMED_SCHEME_ERROR);
      }
      return stringScheme;
    }
    function normalize(uri, options) {
      if (typeof uri === "string") {
        uri = /** @type {T} */
        normalizeString(uri, options);
      } else if (typeof uri === "object") {
        uri = /** @type {T} */
        parse3(serialize(uri, options), options);
      }
      return uri;
    }
    function resolve(baseURI, relativeURI, options) {
      const schemelessOptions = options ? Object.assign({ scheme: "null" }, options) : { scheme: "null" };
      const {
        parsed: baseParsed,
        malformedAuthorityOrPort: baseMalformed,
        malformedPercentEncoding: baseMalformedPercentEncoding,
        malformedSchemeSpecific: baseMalformedSchemeSpecific,
        malformedHost: baseMalformedHost,
        malformedScheme: baseMalformedScheme
      } = parseWithStatus(baseURI, schemelessOptions);
      const {
        parsed: relativeParsed,
        malformedAuthorityOrPort: relativeMalformed,
        malformedPercentEncoding: relativeMalformedPercentEncoding,
        malformedSchemeSpecific: relativeMalformedSchemeSpecific,
        malformedHost: relativeMalformedHost,
        malformedScheme: relativeMalformedScheme
      } = parseWithStatus(relativeURI, schemelessOptions);
      if (baseMalformed || relativeMalformed || baseMalformedPercentEncoding || relativeMalformedPercentEncoding || baseMalformedSchemeSpecific || relativeMalformedSchemeSpecific || baseMalformedHost || relativeMalformedHost || baseMalformedScheme || relativeMalformedScheme) {
        throw new Error(baseParsed.error || relativeParsed.error || "URI is malformed.");
      }
      const resolved = resolveComponent(baseParsed, relativeParsed, schemelessOptions, true);
      const resolvedSchemeHandler = getSchemeHandler(options && options.scheme || resolved.scheme);
      const resolvedHost = resolved.host;
      const resolvedHostIsIP = resolvedHost !== void 0 && resolvedHost !== "" && (isIPv4(resolvedHost) || normalizeIPv6(resolvedHost).isIPV6);
      if (hasForbiddenDomainHost(resolved, options || {}, resolvedSchemeHandler, resolvedHostIsIP)) {
        throw new Error(MALFORMED_HOST_ERROR);
      }
      canonicalizeHost(resolved, options || {}, resolvedSchemeHandler, resolvedHostIsIP);
      const encodedASCIIHost = resolvedHost && resolvedHost.indexOf("%") !== -1 && !new RegExp("\\P{ASCII}", "u").test(resolvedHost);
      if (resolved.error && !encodedASCIIHost) {
        throw new Error(resolved.error);
      }
      schemelessOptions.skipEscape = true;
      return serialize(resolved, schemelessOptions);
    }
    function resolveComponent(base, relative, options, skipNormalization) {
      const target = {};
      if (!skipNormalization) {
        base = parse3(serialize(base, options), options);
        relative = parse3(serialize(relative, options), options);
      }
      options = options || {};
      if (!options.tolerant && relative.scheme) {
        target.scheme = relative.scheme;
        target.userinfo = relative.userinfo;
        target.host = relative.host;
        target.port = relative.port;
        target.path = removeDotSegments(relative.path || "");
        target.query = relative.query;
      } else {
        if (relative.userinfo !== void 0 || relative.host !== void 0 || relative.port !== void 0) {
          target.userinfo = relative.userinfo;
          target.host = relative.host;
          target.port = relative.port;
          target.path = removeDotSegments(relative.path || "");
          target.query = relative.query;
        } else {
          if (!relative.path) {
            target.path = base.path;
            if (relative.query !== void 0) {
              target.query = relative.query;
            } else {
              target.query = base.query;
            }
          } else {
            if (relative.path[0] === "/") {
              target.path = removeDotSegments(relative.path);
            } else {
              const baseHasAuthority = base.userinfo !== void 0 || base.host !== void 0 || base.port !== void 0;
              if (baseHasAuthority && !base.path) {
                target.path = "/" + relative.path;
              } else if (!base.path) {
                target.path = relative.path;
              } else {
                target.path = base.path.slice(0, base.path.lastIndexOf("/") + 1) + relative.path;
              }
              target.path = base.scheme === void 0 && !baseHasAuthority && target.path[0] !== "/" ? removeDotSegmentsRelative(target.path) : removeDotSegments(target.path);
            }
            target.query = relative.query;
          }
          target.userinfo = base.userinfo;
          target.host = base.host;
          target.port = base.port;
        }
        target.scheme = base.scheme;
      }
      target.fragment = relative.fragment;
      return target;
    }
    function equal(uriA, uriB, options) {
      const normalizedA = normalizeComparableURI(uriA, options);
      const normalizedB = normalizeComparableURI(uriB, options);
      return normalizedA !== void 0 && normalizedB !== void 0 && normalizedA === normalizedB;
    }
    function serialize(cmpts, opts) {
      const component = {
        host: cmpts.host,
        scheme: cmpts.scheme,
        userinfo: cmpts.userinfo,
        port: cmpts.port,
        path: cmpts.path,
        query: cmpts.query,
        nid: cmpts.nid,
        nss: cmpts.nss,
        uuid: cmpts.uuid,
        fragment: cmpts.fragment,
        reference: cmpts.reference,
        resourceName: cmpts.resourceName,
        secure: cmpts.secure,
        error: ""
      };
      const options = Object.assign({}, opts);
      const uriTokens = [];
      if (component.scheme) {
        component.scheme = validateScheme(component.scheme);
      }
      const schemeHandler = getSchemeHandler(options.scheme || component.scheme);
      if (schemeHandler && schemeHandler.serialize) schemeHandler.serialize(component, options);
      const hasAuthority = component.userinfo !== void 0 || component.host !== void 0 || component.port !== void 0;
      const schemelessReference = (component.scheme === void 0 || options.reference === "suffix") && !hasAuthority;
      const pathNoScheme = !options.skipEscape && schemelessReference;
      if (component.path !== void 0) {
        if (!options.skipEscape) {
          component.path = serializePathEncoding(component.path, pathNoScheme);
        } else {
          component.path = normalizePercentEncoding(component.path);
        }
      }
      if (options.reference !== "suffix" && component.scheme) {
        component.scheme = validateScheme(component.scheme);
        uriTokens.push(component.scheme, ":");
      }
      const authority = recomposeAuthority(component);
      if (authority !== void 0) {
        if (options.reference !== "suffix") {
          uriTokens.push("//");
        }
        uriTokens.push(authority);
        if (component.path && component.path[0] !== "/") {
          uriTokens.push("/");
        }
      }
      if (component.path !== void 0) {
        let s = component.path;
        if (!options.absolutePath && (!schemeHandler || !schemeHandler.absolutePath)) {
          s = schemelessReference && s[0] !== "/" ? removeDotSegmentsRelative(s) : removeDotSegments(s);
        }
        if (schemelessReference) {
          s = serializePathEncoding(s, true);
        }
        if (authority === void 0 && s[0] === "/" && s[1] === "/") {
          s = "/%2F" + s.slice(2);
        }
        uriTokens.push(s);
      }
      if (component.query !== void 0) {
        uriTokens.push("?", encodeQuery(component.query));
      }
      if (component.fragment !== void 0) {
        uriTokens.push("#", encodeFragment(component.fragment));
      }
      return uriTokens.join("");
    }
    var URI_PARSE = /^(?:([^#/:?]+):)?(?:\/\/((?:([^#/?@]*)@)?(\[[^#/?\]]+\]|[^#/:?]*)(?::(\d*))?))?([^#?]*)(?:\?([^#]*))?(?:#((?:.|[\n\r])*))?/u;
    var AUTHORITY_PREFIX = /^(?:[^#/:?]+:)?\/\/([^/?#]*)/;
    var AUTHORITY_INTRODUCER_REGION = /^(?:[^#/:?]+:)?([/\\\t\n\r]*)/;
    function getParseError(parsed, matches) {
      if (matches[2] !== void 0 && parsed.path && parsed.path[0] !== "/") {
        return 'URI path must start with "/" when authority is present.';
      }
      if (typeof parsed.port === "number" && (parsed.port < 0 || parsed.port > 65535)) {
        return "URI port is malformed.";
      }
      return void 0;
    }
    function hasMalformedPercentEncoding(component) {
      if (component === void 0) return false;
      let percent = component.indexOf("%");
      while (percent !== -1) {
        if (percent + 2 >= component.length || !/^[\da-f]{2}$/iu.test(component.slice(percent + 1, percent + 3))) {
          return true;
        }
        percent = component.indexOf("%", percent + 3);
      }
      return false;
    }
    function isIPLiteral(host) {
      return host[0] === "[" && host[host.length - 1] === "]";
    }
    function hasMalformedComponentPercentEncoding(matches) {
      const host = matches[4];
      return hasMalformedPercentEncoding(matches[3]) || host !== void 0 && !isIPLiteral(host) && hasMalformedPercentEncoding(host) || hasMalformedPercentEncoding(matches[6]) || hasMalformedPercentEncoding(matches[7]) || hasMalformedPercentEncoding(matches[8]);
    }
    function canonicalizeHost(parsed, options, schemeHandler, isIP) {
      if (hasForbiddenDomainHost(parsed, options, schemeHandler, isIP)) {
        parsed.error = parsed.error || MALFORMED_HOST_ERROR;
        return true;
      }
      if (!options.unicodeSupport && (!schemeHandler || !schemeHandler.unicodeSupport) && parsed.host && !isIPLiteral(parsed.host) && (options.domainHost || schemeHandler && schemeHandler.domainHost) && isIP === false && nonSimpleDomain(parsed.host)) {
        let url;
        try {
          url = new URL("http://" + parsed.host);
        } catch (e) {
          parsed.error = parsed.error || "Host's domain name can not be converted to ASCII: " + e;
          return true;
        }
        if (!isHostOnlyURL(url)) {
          parsed.error = parsed.error || MALFORMED_HOST_ERROR;
          return true;
        }
        parsed.host = url.hostname;
      }
      return false;
    }
    function hasForbiddenDomainHost(parsed, options, schemeHandler, isIP) {
      return Boolean(
        parsed.host && isIP === false && !isIPLiteral(parsed.host) && (options.domainHost || schemeHandler && schemeHandler.domainHost) && FORBIDDEN_DOMAIN_HOST_CHARACTER.test(parsed.host)
      );
    }
    function isHostOnlyURL(url) {
      return url.username === "" && url.password === "" && url.port === "" && url.pathname === "/" && url.search === "" && url.hash === "" && url.hostname !== "";
    }
    function parseWithStatus(uri, opts) {
      const options = Object.assign({}, opts);
      const parsed = {
        scheme: void 0,
        userinfo: void 0,
        host: "",
        port: void 0,
        path: "",
        query: void 0,
        fragment: void 0
      };
      let malformedAuthorityOrPort = false;
      let malformedPercentEncoding = false;
      let malformedSchemeSpecific = false;
      let malformedHost = false;
      let malformedIPLiteral = false;
      let malformedScheme = false;
      let isIP = false;
      if (options.reference === "suffix") {
        if (options.scheme) {
          uri = options.scheme + ":" + uri;
        } else {
          uri = "//" + uri;
        }
      }
      const authorityMatch = uri.match(AUTHORITY_PREFIX);
      if (authorityMatch !== null && authorityMatch[1].indexOf("\\") !== -1) {
        parsed.error = "URI authority must not contain a literal backslash.";
        malformedAuthorityOrPort = true;
      }
      const introducerMatch = uri.match(AUTHORITY_INTRODUCER_REGION);
      if (introducerMatch !== null) {
        const region = introducerMatch[1];
        const normalizedRegion = region.replace(/[\t\n\r]/g, "");
        if (normalizedRegion.length >= 2) {
          if (normalizedRegion.slice(0, 2) !== "//") {
            parsed.error = parsed.error || "URI authority must not contain a literal backslash.";
            malformedAuthorityOrPort = true;
          } else if (region.length !== normalizedRegion.length) {
            parsed.error = parsed.error || "URI authority introducer must not contain whitespace.";
            malformedAuthorityOrPort = true;
          }
        }
      }
      const matches = uri.match(URI_PARSE);
      if (matches) {
        parsed.scheme = matches[1];
        parsed.userinfo = matches[3];
        parsed.host = matches[4];
        parsed.port = parseInt(matches[5], 10);
        parsed.path = matches[6] || "";
        parsed.query = matches[7];
        parsed.fragment = matches[8];
        if (parsed.scheme !== void 0) {
          if (VALID_SCHEME.test(parsed.scheme)) {
            parsed.scheme = parsed.scheme.toLowerCase();
          } else {
            parsed.error = parsed.error || MALFORMED_SCHEME_ERROR;
            malformedScheme = true;
          }
        }
        malformedPercentEncoding = hasMalformedComponentPercentEncoding(matches);
        if (malformedPercentEncoding) {
          parsed.error = parsed.error || "URI contains malformed percent-encoding.";
        }
        if (isNaN(parsed.port)) {
          parsed.port = matches[5];
        }
        const parseError = getParseError(parsed, matches);
        if (parseError !== void 0) {
          parsed.error = parsed.error || parseError;
          malformedAuthorityOrPort = true;
        }
        if (parsed.host) {
          const ipv4result = isIPv4(parsed.host);
          if (ipv4result === false) {
            const bracketedIPLiteral = isIPLiteral(parsed.host);
            const hasIPLiteralBracket = parsed.host.indexOf("[") !== -1 || parsed.host.indexOf("]") !== -1;
            const ipv6result = normalizeIPv6(parsed.host);
            isIP = ipv6result.isIPV6 || ipv6result.isIPVFuture === true;
            malformedIPLiteral = hasIPLiteralBracket && (!bracketedIPLiteral || ipv6result.error === true);
            parsed.host = isIP ? ipv6result.host : ipv6result.host.toLowerCase();
            if (malformedIPLiteral) {
              parsed.error = parsed.error || MALFORMED_HOST_ERROR;
              malformedAuthorityOrPort = true;
            }
          } else {
            isIP = true;
          }
        }
        if (parsed.scheme === void 0 && parsed.userinfo === void 0 && parsed.host === void 0 && parsed.port === void 0 && parsed.query === void 0 && !parsed.path) {
          parsed.reference = "same-document";
        } else if (parsed.scheme === void 0) {
          parsed.reference = "relative";
        } else if (parsed.fragment === void 0) {
          parsed.reference = "absolute";
        } else {
          parsed.reference = "uri";
        }
        if (options.reference && options.reference !== "suffix" && options.reference !== parsed.reference) {
          parsed.error = parsed.error || "URI is not a " + options.reference + " reference.";
        }
        const schemeHandler = getSchemeHandler(options.scheme || parsed.scheme);
        if (!malformedIPLiteral) {
          malformedHost = canonicalizeHost(parsed, options, schemeHandler, isIP);
        }
        if (uri.indexOf("%") !== -1 && parsed.host !== void 0 && !malformedIPLiteral) {
          let host = isIP ? parsed.host : normalizePercentEncoding(parsed.host, true);
          if (!isIP) {
            host = normalizePercentEncoding(host.toLowerCase());
          }
          parsed.host = isIP || options.scheme !== "null" ? reescapeHostDelimiters(host, isIP) : host;
        }
        if (!schemeHandler || schemeHandler && !schemeHandler.skipNormalize) {
          if (parsed.path) {
            parsed.path = normalizePathEncoding(parsed.path);
          }
          if (parsed.query) {
            parsed.query = normalizeQueryFragmentEncoding(parsed.query);
          }
          if (parsed.fragment) {
            parsed.fragment = normalizeQueryFragmentEncoding(parsed.fragment);
          }
        }
        if (schemeHandler && schemeHandler.parse) {
          schemeHandler.parse(parsed, options);
          if (schemeHandler === SCHEMES.urn && parsed.nid === void 0) {
            malformedSchemeSpecific = true;
          }
        }
      } else {
        parsed.error = parsed.error || "URI can not be parsed.";
      }
      return { parsed, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme };
    }
    function parse3(uri, opts) {
      return parseWithStatus(uri, opts).parsed;
    }
    function normalizeString(uri, opts) {
      return normalizeStringWithStatus(uri, opts).normalized;
    }
    function normalizeStringWithStatus(uri, opts) {
      const { parsed, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme } = parseWithStatus(uri, opts);
      return {
        normalized: malformedAuthorityOrPort || malformedPercentEncoding || malformedSchemeSpecific || malformedHost || malformedScheme ? uri : serialize(parsed, opts),
        malformedAuthorityOrPort,
        malformedPercentEncoding,
        malformedSchemeSpecific,
        malformedHost,
        malformedScheme
      };
    }
    function normalizeComparableURI(uri, opts) {
      if (typeof uri !== "string" && typeof uri !== "object") {
        return void 0;
      }
      let value;
      try {
        value = typeof uri === "string" ? uri : serialize(uri, opts);
      } catch {
        return void 0;
      }
      const { normalized, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme } = normalizeStringWithStatus(value, opts);
      return malformedAuthorityOrPort || malformedPercentEncoding || malformedSchemeSpecific || malformedHost || malformedScheme ? void 0 : normalized;
    }
    var fastUri = {
      SCHEMES,
      normalize,
      resolve,
      resolveComponent,
      equal,
      serialize,
      parse: parse3
    };
    module.exports = fastUri;
    module.exports.default = fastUri;
    module.exports.fastUri = fastUri;
  }
});

// node_modules/ajv/dist/runtime/uri.js
var require_uri = __commonJS({
  "node_modules/ajv/dist/runtime/uri.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var uri = require_fast_uri();
    uri.code = 'require("ajv/dist/runtime/uri").default';
    exports.default = uri;
  }
});

// node_modules/ajv/dist/core.js
var require_core = __commonJS({
  "node_modules/ajv/dist/core.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = void 0;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var validation_error_1 = require_validation_error();
    var ref_error_1 = require_ref_error();
    var rules_1 = require_rules();
    var compile_1 = require_compile();
    var codegen_2 = require_codegen();
    var resolve_1 = require_resolve();
    var dataType_1 = require_dataType();
    var util_1 = require_util();
    var $dataRefSchema = require_data();
    var uri_1 = require_uri();
    var defaultRegExp = (str, flags) => new RegExp(str, flags);
    defaultRegExp.code = "new RegExp";
    var META_IGNORE_OPTIONS = ["removeAdditional", "useDefaults", "coerceTypes"];
    var EXT_SCOPE_NAMES = /* @__PURE__ */ new Set([
      "validate",
      "serialize",
      "parse",
      "wrapper",
      "root",
      "schema",
      "keyword",
      "pattern",
      "formats",
      "validate$data",
      "func",
      "obj",
      "Error"
    ]);
    var removedOptions = {
      errorDataPath: "",
      format: "`validateFormats: false` can be used instead.",
      nullable: '"nullable" keyword is supported by default.',
      jsonPointers: "Deprecated jsPropertySyntax can be used instead.",
      extendRefs: "Deprecated ignoreKeywordsWithRef can be used instead.",
      missingRefs: "Pass empty schema with $id that should be ignored to ajv.addSchema.",
      processCode: "Use option `code: {process: (code, schemaEnv: object) => string}`",
      sourceCode: "Use option `code: {source: true}`",
      strictDefaults: "It is default now, see option `strict`.",
      strictKeywords: "It is default now, see option `strict`.",
      uniqueItems: '"uniqueItems" keyword is always validated.',
      unknownFormats: "Disable strict mode or pass `true` to `ajv.addFormat` (or `formats` option).",
      cache: "Map is used as cache, schema object as key.",
      serialize: "Map is used as cache, schema object as key.",
      ajvErrors: "It is default now."
    };
    var deprecatedOptions = {
      ignoreKeywordsWithRef: "",
      jsPropertySyntax: "",
      unicode: '"minLength"/"maxLength" account for unicode characters by default.'
    };
    var MAX_EXPRESSION = 200;
    function requiredOptions(o) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0;
      const s = o.strict;
      const _optz = (_a = o.code) === null || _a === void 0 ? void 0 : _a.optimize;
      const optimize = _optz === true || _optz === void 0 ? 1 : _optz || 0;
      const regExp = (_c = (_b = o.code) === null || _b === void 0 ? void 0 : _b.regExp) !== null && _c !== void 0 ? _c : defaultRegExp;
      const uriResolver = (_d = o.uriResolver) !== null && _d !== void 0 ? _d : uri_1.default;
      return {
        strictSchema: (_f = (_e = o.strictSchema) !== null && _e !== void 0 ? _e : s) !== null && _f !== void 0 ? _f : true,
        strictNumbers: (_h = (_g = o.strictNumbers) !== null && _g !== void 0 ? _g : s) !== null && _h !== void 0 ? _h : true,
        strictTypes: (_k = (_j = o.strictTypes) !== null && _j !== void 0 ? _j : s) !== null && _k !== void 0 ? _k : "log",
        strictTuples: (_m = (_l = o.strictTuples) !== null && _l !== void 0 ? _l : s) !== null && _m !== void 0 ? _m : "log",
        strictRequired: (_p = (_o = o.strictRequired) !== null && _o !== void 0 ? _o : s) !== null && _p !== void 0 ? _p : false,
        code: o.code ? { ...o.code, optimize, regExp } : { optimize, regExp },
        loopRequired: (_q = o.loopRequired) !== null && _q !== void 0 ? _q : MAX_EXPRESSION,
        loopEnum: (_r = o.loopEnum) !== null && _r !== void 0 ? _r : MAX_EXPRESSION,
        meta: (_s = o.meta) !== null && _s !== void 0 ? _s : true,
        messages: (_t = o.messages) !== null && _t !== void 0 ? _t : true,
        inlineRefs: (_u = o.inlineRefs) !== null && _u !== void 0 ? _u : true,
        schemaId: (_v = o.schemaId) !== null && _v !== void 0 ? _v : "$id",
        addUsedSchema: (_w = o.addUsedSchema) !== null && _w !== void 0 ? _w : true,
        validateSchema: (_x = o.validateSchema) !== null && _x !== void 0 ? _x : true,
        validateFormats: (_y = o.validateFormats) !== null && _y !== void 0 ? _y : true,
        unicodeRegExp: (_z = o.unicodeRegExp) !== null && _z !== void 0 ? _z : true,
        int32range: (_0 = o.int32range) !== null && _0 !== void 0 ? _0 : true,
        uriResolver
      };
    }
    var Ajv2 = class {
      constructor(opts = {}) {
        this.schemas = {};
        this.refs = {};
        this.formats = /* @__PURE__ */ Object.create(null);
        this._compilations = /* @__PURE__ */ new Set();
        this._loading = {};
        this._cache = /* @__PURE__ */ new Map();
        opts = this.opts = { ...opts, ...requiredOptions(opts) };
        const { es5, lines } = this.opts.code;
        this.scope = new codegen_2.ValueScope({ scope: {}, prefixes: EXT_SCOPE_NAMES, es5, lines });
        this.logger = getLogger(opts.logger);
        const formatOpt = opts.validateFormats;
        opts.validateFormats = false;
        this.RULES = (0, rules_1.getRules)();
        checkOptions.call(this, removedOptions, opts, "NOT SUPPORTED");
        checkOptions.call(this, deprecatedOptions, opts, "DEPRECATED", "warn");
        this._metaOpts = getMetaSchemaOptions.call(this);
        if (opts.formats)
          addInitialFormats.call(this);
        this._addVocabularies();
        this._addDefaultMetaSchema();
        if (opts.keywords)
          addInitialKeywords.call(this, opts.keywords);
        if (typeof opts.meta == "object")
          this.addMetaSchema(opts.meta);
        addInitialSchemas.call(this);
        opts.validateFormats = formatOpt;
      }
      _addVocabularies() {
        this.addKeyword("$async");
      }
      _addDefaultMetaSchema() {
        const { $data, meta, schemaId } = this.opts;
        let _dataRefSchema = $dataRefSchema;
        if (schemaId === "id") {
          _dataRefSchema = { ...$dataRefSchema };
          _dataRefSchema.id = _dataRefSchema.$id;
          delete _dataRefSchema.$id;
        }
        if (meta && $data)
          this.addMetaSchema(_dataRefSchema, _dataRefSchema[schemaId], false);
      }
      defaultMeta() {
        const { meta, schemaId } = this.opts;
        return this.opts.defaultMeta = typeof meta == "object" ? meta[schemaId] || meta : void 0;
      }
      validate(schemaKeyRef, data) {
        let v;
        if (typeof schemaKeyRef == "string") {
          v = this.getSchema(schemaKeyRef);
          if (!v)
            throw new Error(`no schema with key or ref "${schemaKeyRef}"`);
        } else {
          v = this.compile(schemaKeyRef);
        }
        const valid = v(data);
        if (!("$async" in v))
          this.errors = v.errors;
        return valid;
      }
      compile(schema, _meta) {
        const sch = this._addSchema(schema, _meta);
        return sch.validate || this._compileSchemaEnv(sch);
      }
      compileAsync(schema, meta) {
        if (typeof this.opts.loadSchema != "function") {
          throw new Error("options.loadSchema should be a function");
        }
        const { loadSchema } = this.opts;
        return runCompileAsync.call(this, schema, meta);
        async function runCompileAsync(_schema, _meta) {
          await loadMetaSchema.call(this, _schema.$schema);
          const sch = this._addSchema(_schema, _meta);
          return sch.validate || _compileAsync.call(this, sch);
        }
        async function loadMetaSchema($ref) {
          if ($ref && !this.getSchema($ref)) {
            await runCompileAsync.call(this, { $ref }, true);
          }
        }
        async function _compileAsync(sch) {
          try {
            return this._compileSchemaEnv(sch);
          } catch (e) {
            if (!(e instanceof ref_error_1.default))
              throw e;
            checkLoaded.call(this, e);
            await loadMissingSchema.call(this, e.missingSchema);
            return _compileAsync.call(this, sch);
          }
        }
        function checkLoaded({ missingSchema: ref, missingRef }) {
          if (this.refs[ref]) {
            throw new Error(`AnySchema ${ref} is loaded but ${missingRef} cannot be resolved`);
          }
        }
        async function loadMissingSchema(ref) {
          const _schema = await _loadSchema.call(this, ref);
          if (!this.refs[ref])
            await loadMetaSchema.call(this, _schema.$schema);
          if (!this.refs[ref])
            this.addSchema(_schema, ref, meta);
        }
        async function _loadSchema(ref) {
          const p = this._loading[ref];
          if (p)
            return p;
          try {
            return await (this._loading[ref] = loadSchema(ref));
          } finally {
            delete this._loading[ref];
          }
        }
      }
      // Adds schema to the instance
      addSchema(schema, key, _meta, _validateSchema = this.opts.validateSchema) {
        if (Array.isArray(schema)) {
          for (const sch of schema)
            this.addSchema(sch, void 0, _meta, _validateSchema);
          return this;
        }
        let id;
        if (typeof schema === "object") {
          const { schemaId } = this.opts;
          id = schema[schemaId];
          if (id !== void 0 && typeof id != "string") {
            throw new Error(`schema ${schemaId} must be string`);
          }
        }
        key = (0, resolve_1.normalizeId)(key || id);
        this._checkUnique(key);
        this.schemas[key] = this._addSchema(schema, _meta, key, _validateSchema, true);
        return this;
      }
      // Add schema that will be used to validate other schemas
      // options in META_IGNORE_OPTIONS are alway set to false
      addMetaSchema(schema, key, _validateSchema = this.opts.validateSchema) {
        this.addSchema(schema, key, true, _validateSchema);
        return this;
      }
      //  Validate schema against its meta-schema
      validateSchema(schema, throwOrLogError) {
        if (typeof schema == "boolean")
          return true;
        let $schema;
        $schema = schema.$schema;
        if ($schema !== void 0 && typeof $schema != "string") {
          throw new Error("$schema must be a string");
        }
        $schema = $schema || this.opts.defaultMeta || this.defaultMeta();
        if (!$schema) {
          this.logger.warn("meta-schema not available");
          this.errors = null;
          return true;
        }
        const valid = this.validate($schema, schema);
        if (!valid && throwOrLogError) {
          const message = "schema is invalid: " + this.errorsText();
          if (this.opts.validateSchema === "log")
            this.logger.error(message);
          else
            throw new Error(message);
        }
        return valid;
      }
      // Get compiled schema by `key` or `ref`.
      // (`key` that was passed to `addSchema` or full schema reference - `schema.$id` or resolved id)
      getSchema(keyRef) {
        let sch;
        while (typeof (sch = getSchEnv.call(this, keyRef)) == "string")
          keyRef = sch;
        if (sch === void 0) {
          const { schemaId } = this.opts;
          const root = new compile_1.SchemaEnv({ schema: {}, schemaId });
          sch = compile_1.resolveSchema.call(this, root, keyRef);
          if (!sch)
            return;
          this.refs[keyRef] = sch;
        }
        return sch.validate || this._compileSchemaEnv(sch);
      }
      // Remove cached schema(s).
      // If no parameter is passed all schemas but meta-schemas are removed.
      // If RegExp is passed all schemas with key/id matching pattern but meta-schemas are removed.
      // Even if schema is referenced by other schemas it still can be removed as other schemas have local references.
      removeSchema(schemaKeyRef) {
        if (schemaKeyRef instanceof RegExp) {
          this._removeAllSchemas(this.schemas, schemaKeyRef);
          this._removeAllSchemas(this.refs, schemaKeyRef);
          return this;
        }
        switch (typeof schemaKeyRef) {
          case "undefined":
            this._removeAllSchemas(this.schemas);
            this._removeAllSchemas(this.refs);
            this._cache.clear();
            return this;
          case "string": {
            const sch = getSchEnv.call(this, schemaKeyRef);
            if (typeof sch == "object")
              this._cache.delete(sch.schema);
            delete this.schemas[schemaKeyRef];
            delete this.refs[schemaKeyRef];
            return this;
          }
          case "object": {
            const cacheKey = schemaKeyRef;
            this._cache.delete(cacheKey);
            let id = schemaKeyRef[this.opts.schemaId];
            if (id) {
              id = (0, resolve_1.normalizeId)(id);
              delete this.schemas[id];
              delete this.refs[id];
            }
            return this;
          }
          default:
            throw new Error("ajv.removeSchema: invalid parameter");
        }
      }
      // add "vocabulary" - a collection of keywords
      addVocabulary(definitions) {
        for (const def of definitions)
          this.addKeyword(def);
        return this;
      }
      addKeyword(kwdOrDef, def) {
        let keyword;
        if (typeof kwdOrDef == "string") {
          keyword = kwdOrDef;
          if (typeof def == "object") {
            this.logger.warn("these parameters are deprecated, see docs for addKeyword");
            def.keyword = keyword;
          }
        } else if (typeof kwdOrDef == "object" && def === void 0) {
          def = kwdOrDef;
          keyword = def.keyword;
          if (Array.isArray(keyword) && !keyword.length) {
            throw new Error("addKeywords: keyword must be string or non-empty array");
          }
        } else {
          throw new Error("invalid addKeywords parameters");
        }
        checkKeyword.call(this, keyword, def);
        if (!def) {
          (0, util_1.eachItem)(keyword, (kwd) => addRule.call(this, kwd));
          return this;
        }
        keywordMetaschema.call(this, def);
        const definition = {
          ...def,
          type: (0, dataType_1.getJSONTypes)(def.type),
          schemaType: (0, dataType_1.getJSONTypes)(def.schemaType)
        };
        (0, util_1.eachItem)(keyword, definition.type.length === 0 ? (k) => addRule.call(this, k, definition) : (k) => definition.type.forEach((t) => addRule.call(this, k, definition, t)));
        return this;
      }
      getKeyword(keyword) {
        const rule = this.RULES.all[keyword];
        return typeof rule == "object" ? rule.definition : !!rule;
      }
      // Remove keyword
      removeKeyword(keyword) {
        const { RULES } = this;
        delete RULES.keywords[keyword];
        delete RULES.all[keyword];
        for (const group of RULES.rules) {
          const i = group.rules.findIndex((rule) => rule.keyword === keyword);
          if (i >= 0)
            group.rules.splice(i, 1);
        }
        return this;
      }
      // Add format
      addFormat(name, format) {
        if (typeof format == "string")
          format = new RegExp(format);
        this.formats[name] = format;
        return this;
      }
      errorsText(errors = this.errors, { separator = ", ", dataVar = "data" } = {}) {
        if (!errors || errors.length === 0)
          return "No errors";
        return errors.map((e) => `${dataVar}${e.instancePath} ${e.message}`).reduce((text, msg) => text + separator + msg);
      }
      $dataMetaSchema(metaSchema, keywordsJsonPointers) {
        const rules = this.RULES.all;
        metaSchema = JSON.parse(JSON.stringify(metaSchema));
        for (const jsonPointer of keywordsJsonPointers) {
          const segments = jsonPointer.split("/").slice(1);
          let keywords = metaSchema;
          for (const seg of segments)
            keywords = keywords[seg];
          for (const key in rules) {
            const rule = rules[key];
            if (typeof rule != "object")
              continue;
            const { $data } = rule.definition;
            const schema = keywords[key];
            if ($data && schema)
              keywords[key] = schemaOrData(schema);
          }
        }
        return metaSchema;
      }
      _removeAllSchemas(schemas, regex) {
        for (const keyRef in schemas) {
          const sch = schemas[keyRef];
          if (!regex || regex.test(keyRef)) {
            if (typeof sch == "string") {
              delete schemas[keyRef];
            } else if (sch && !sch.meta) {
              this._cache.delete(sch.schema);
              delete schemas[keyRef];
            }
          }
        }
      }
      _addSchema(schema, meta, baseId, validateSchema = this.opts.validateSchema, addSchema = this.opts.addUsedSchema) {
        let id;
        const { schemaId } = this.opts;
        if (typeof schema == "object") {
          id = schema[schemaId];
        } else {
          if (this.opts.jtd)
            throw new Error("schema must be object");
          else if (typeof schema != "boolean")
            throw new Error("schema must be object or boolean");
        }
        let sch = this._cache.get(schema);
        if (sch !== void 0)
          return sch;
        baseId = (0, resolve_1.normalizeId)(id || baseId);
        const localRefs = resolve_1.getSchemaRefs.call(this, schema, baseId);
        sch = new compile_1.SchemaEnv({ schema, schemaId, meta, baseId, localRefs });
        this._cache.set(sch.schema, sch);
        if (addSchema && !baseId.startsWith("#")) {
          if (baseId)
            this._checkUnique(baseId);
          this.refs[baseId] = sch;
        }
        if (validateSchema)
          this.validateSchema(schema, true);
        return sch;
      }
      _checkUnique(id) {
        if (this.schemas[id] || this.refs[id]) {
          throw new Error(`schema with key or id "${id}" already exists`);
        }
      }
      _compileSchemaEnv(sch) {
        if (sch.meta)
          this._compileMetaSchema(sch);
        else
          compile_1.compileSchema.call(this, sch);
        if (!sch.validate)
          throw new Error("ajv implementation error");
        return sch.validate;
      }
      _compileMetaSchema(sch) {
        const currentOpts = this.opts;
        this.opts = this._metaOpts;
        try {
          compile_1.compileSchema.call(this, sch);
        } finally {
          this.opts = currentOpts;
        }
      }
    };
    Ajv2.ValidationError = validation_error_1.default;
    Ajv2.MissingRefError = ref_error_1.default;
    exports.default = Ajv2;
    function checkOptions(checkOpts, options, msg, log = "error") {
      for (const key in checkOpts) {
        const opt = key;
        if (opt in options)
          this.logger[log](`${msg}: option ${key}. ${checkOpts[opt]}`);
      }
    }
    function getSchEnv(keyRef) {
      keyRef = (0, resolve_1.normalizeId)(keyRef);
      return this.schemas[keyRef] || this.refs[keyRef];
    }
    function addInitialSchemas() {
      const optsSchemas = this.opts.schemas;
      if (!optsSchemas)
        return;
      if (Array.isArray(optsSchemas))
        this.addSchema(optsSchemas);
      else
        for (const key in optsSchemas)
          this.addSchema(optsSchemas[key], key);
    }
    function addInitialFormats() {
      for (const name in this.opts.formats) {
        const format = this.opts.formats[name];
        if (format)
          this.addFormat(name, format);
      }
    }
    function addInitialKeywords(defs) {
      if (Array.isArray(defs)) {
        this.addVocabulary(defs);
        return;
      }
      this.logger.warn("keywords option as map is deprecated, pass array");
      for (const keyword in defs) {
        const def = defs[keyword];
        if (!def.keyword)
          def.keyword = keyword;
        this.addKeyword(def);
      }
    }
    function getMetaSchemaOptions() {
      const metaOpts = { ...this.opts };
      for (const opt of META_IGNORE_OPTIONS)
        delete metaOpts[opt];
      return metaOpts;
    }
    var noLogs = { log() {
    }, warn() {
    }, error() {
    } };
    function getLogger(logger) {
      if (logger === false)
        return noLogs;
      if (logger === void 0)
        return console;
      if (logger.log && logger.warn && logger.error)
        return logger;
      throw new Error("logger must implement log, warn and error methods");
    }
    var KEYWORD_NAME = /^[a-z_$][a-z0-9_$:-]*$/i;
    function checkKeyword(keyword, def) {
      const { RULES } = this;
      (0, util_1.eachItem)(keyword, (kwd) => {
        if (RULES.keywords[kwd])
          throw new Error(`Keyword ${kwd} is already defined`);
        if (!KEYWORD_NAME.test(kwd))
          throw new Error(`Keyword ${kwd} has invalid name`);
      });
      if (!def)
        return;
      if (def.$data && !("code" in def || "validate" in def)) {
        throw new Error('$data keyword must have "code" or "validate" function');
      }
    }
    function addRule(keyword, definition, dataType) {
      var _a;
      const post = definition === null || definition === void 0 ? void 0 : definition.post;
      if (dataType && post)
        throw new Error('keyword with "post" flag cannot have "type"');
      const { RULES } = this;
      let ruleGroup = post ? RULES.post : RULES.rules.find(({ type: t }) => t === dataType);
      if (!ruleGroup) {
        ruleGroup = { type: dataType, rules: [] };
        RULES.rules.push(ruleGroup);
      }
      RULES.keywords[keyword] = true;
      if (!definition)
        return;
      const rule = {
        keyword,
        definition: {
          ...definition,
          type: (0, dataType_1.getJSONTypes)(definition.type),
          schemaType: (0, dataType_1.getJSONTypes)(definition.schemaType)
        }
      };
      if (definition.before)
        addBeforeRule.call(this, ruleGroup, rule, definition.before);
      else
        ruleGroup.rules.push(rule);
      RULES.all[keyword] = rule;
      (_a = definition.implements) === null || _a === void 0 ? void 0 : _a.forEach((kwd) => this.addKeyword(kwd));
    }
    function addBeforeRule(ruleGroup, rule, before) {
      const i = ruleGroup.rules.findIndex((_rule) => _rule.keyword === before);
      if (i >= 0) {
        ruleGroup.rules.splice(i, 0, rule);
      } else {
        ruleGroup.rules.push(rule);
        this.logger.warn(`rule ${before} is not defined`);
      }
    }
    function keywordMetaschema(def) {
      let { metaSchema } = def;
      if (metaSchema === void 0)
        return;
      if (def.$data && this.opts.$data)
        metaSchema = schemaOrData(metaSchema);
      def.validateSchema = this.compile(metaSchema, true);
    }
    var $dataRef = {
      $ref: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#"
    };
    function schemaOrData(schema) {
      return { anyOf: [schema, $dataRef] };
    }
  }
});

// node_modules/ajv/dist/vocabularies/core/id.js
var require_id = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/id.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var def = {
      keyword: "id",
      code() {
        throw new Error('NOT SUPPORTED: keyword "id", use "$id" for schema ID');
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/core/ref.js
var require_ref = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/ref.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.callRef = exports.getValidate = void 0;
    var ref_error_1 = require_ref_error();
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var compile_1 = require_compile();
    var util_1 = require_util();
    var def = {
      keyword: "$ref",
      schemaType: "string",
      code(cxt) {
        const { gen, schema: $ref, it } = cxt;
        const { baseId, schemaEnv: env, validateName, opts, self } = it;
        const { root } = env;
        if (($ref === "#" || $ref === "#/") && baseId === root.baseId)
          return callRootRef();
        const schOrEnv = compile_1.resolveRef.call(self, root, baseId, $ref);
        if (schOrEnv === void 0)
          throw new ref_error_1.default(it.opts.uriResolver, baseId, $ref);
        if (schOrEnv instanceof compile_1.SchemaEnv)
          return callValidate(schOrEnv);
        return inlineRefSchema(schOrEnv);
        function callRootRef() {
          if (env === root)
            return callRef(cxt, validateName, env, env.$async);
          const rootName = gen.scopeValue("root", { ref: root });
          return callRef(cxt, (0, codegen_1._)`${rootName}.validate`, root, root.$async);
        }
        function callValidate(sch) {
          const v = getValidate(cxt, sch);
          callRef(cxt, v, sch, sch.$async);
        }
        function inlineRefSchema(sch) {
          const schName = gen.scopeValue("schema", opts.code.source === true ? { ref: sch, code: (0, codegen_1.stringify)(sch) } : { ref: sch });
          const valid = gen.name("valid");
          const schCxt = cxt.subschema({
            schema: sch,
            dataTypes: [],
            schemaPath: codegen_1.nil,
            topSchemaRef: schName,
            errSchemaPath: $ref
          }, valid);
          cxt.mergeEvaluated(schCxt);
          cxt.ok(valid);
        }
      }
    };
    function getValidate(cxt, sch) {
      const { gen } = cxt;
      return sch.validate ? gen.scopeValue("validate", { ref: sch.validate }) : (0, codegen_1._)`${gen.scopeValue("wrapper", { ref: sch })}.validate`;
    }
    exports.getValidate = getValidate;
    function callRef(cxt, v, sch, $async) {
      const { gen, it } = cxt;
      const { allErrors, schemaEnv: env, opts } = it;
      const passCxt = opts.passContext ? names_1.default.this : codegen_1.nil;
      if ($async)
        callAsyncRef();
      else
        callSyncRef();
      function callAsyncRef() {
        if (!env.$async)
          throw new Error("async schema referenced by sync schema");
        const valid = gen.let("valid");
        gen.try(() => {
          gen.code((0, codegen_1._)`await ${(0, code_1.callValidateCode)(cxt, v, passCxt)}`);
          addEvaluatedFrom(v);
          if (!allErrors)
            gen.assign(valid, true);
        }, (e) => {
          gen.if((0, codegen_1._)`!(${e} instanceof ${it.ValidationError})`, () => gen.throw(e));
          addErrorsFrom(e);
          if (!allErrors)
            gen.assign(valid, false);
        });
        cxt.ok(valid);
      }
      function callSyncRef() {
        cxt.result((0, code_1.callValidateCode)(cxt, v, passCxt), () => addEvaluatedFrom(v), () => addErrorsFrom(v));
      }
      function addErrorsFrom(source) {
        const errs = (0, codegen_1._)`${source}.errors`;
        gen.assign(names_1.default.vErrors, (0, codegen_1._)`${names_1.default.vErrors} === null ? ${errs} : ${names_1.default.vErrors}.concat(${errs})`);
        gen.assign(names_1.default.errors, (0, codegen_1._)`${names_1.default.vErrors}.length`);
      }
      function addEvaluatedFrom(source) {
        var _a;
        if (!it.opts.unevaluated)
          return;
        const schEvaluated = (_a = sch === null || sch === void 0 ? void 0 : sch.validate) === null || _a === void 0 ? void 0 : _a.evaluated;
        if (it.props !== true) {
          if (schEvaluated && !schEvaluated.dynamicProps) {
            if (schEvaluated.props !== void 0) {
              it.props = util_1.mergeEvaluated.props(gen, schEvaluated.props, it.props);
            }
          } else {
            const props = gen.var("props", (0, codegen_1._)`${source}.evaluated.props`);
            it.props = util_1.mergeEvaluated.props(gen, props, it.props, codegen_1.Name);
          }
        }
        if (it.items !== true) {
          if (schEvaluated && !schEvaluated.dynamicItems) {
            if (schEvaluated.items !== void 0) {
              it.items = util_1.mergeEvaluated.items(gen, schEvaluated.items, it.items);
            }
          } else {
            const items = gen.var("items", (0, codegen_1._)`${source}.evaluated.items`);
            it.items = util_1.mergeEvaluated.items(gen, items, it.items, codegen_1.Name);
          }
        }
      }
    }
    exports.callRef = callRef;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/core/index.js
var require_core2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var id_1 = require_id();
    var ref_1 = require_ref();
    var core = [
      "$schema",
      "$id",
      "$defs",
      "$vocabulary",
      { keyword: "$comment" },
      "definitions",
      id_1.default,
      ref_1.default
    ];
    exports.default = core;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitNumber.js
var require_limitNumber = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitNumber.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var ops = codegen_1.operators;
    var KWDs = {
      maximum: { okStr: "<=", ok: ops.LTE, fail: ops.GT },
      minimum: { okStr: ">=", ok: ops.GTE, fail: ops.LT },
      exclusiveMaximum: { okStr: "<", ok: ops.LT, fail: ops.GTE },
      exclusiveMinimum: { okStr: ">", ok: ops.GT, fail: ops.LTE }
    };
    var error2 = {
      message: ({ keyword, schemaCode }) => (0, codegen_1.str)`must be ${KWDs[keyword].okStr} ${schemaCode}`,
      params: ({ keyword, schemaCode }) => (0, codegen_1._)`{comparison: ${KWDs[keyword].okStr}, limit: ${schemaCode}}`
    };
    var def = {
      keyword: Object.keys(KWDs),
      type: "number",
      schemaType: "number",
      $data: true,
      error: error2,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        cxt.fail$data((0, codegen_1._)`${data} ${KWDs[keyword].fail} ${schemaCode} || isNaN(${data})`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/multipleOf.js
var require_multipleOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/multipleOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error2 = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must be multiple of ${schemaCode}`,
      params: ({ schemaCode }) => (0, codegen_1._)`{multipleOf: ${schemaCode}}`
    };
    var def = {
      keyword: "multipleOf",
      type: "number",
      schemaType: "number",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, data, schemaCode, it } = cxt;
        const prec = it.opts.multipleOfPrecision;
        const res = gen.let("res");
        const invalid = prec ? (0, codegen_1._)`Math.abs(Math.round(${res}) - ${res}) > 1e-${prec}` : (0, codegen_1._)`${res} !== parseInt(${res})`;
        cxt.fail$data((0, codegen_1._)`(${schemaCode} === 0 || (${res} = ${data}/${schemaCode}, ${invalid}))`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/runtime/ucs2length.js
var require_ucs2length = __commonJS({
  "node_modules/ajv/dist/runtime/ucs2length.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    function ucs2length(str) {
      const len = str.length;
      let length = 0;
      let pos = 0;
      let value;
      while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 55296 && value <= 56319 && pos < len) {
          value = str.charCodeAt(pos);
          if ((value & 64512) === 56320)
            pos++;
        }
      }
      return length;
    }
    exports.default = ucs2length;
    ucs2length.code = 'require("ajv/dist/runtime/ucs2length").default';
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitLength.js
var require_limitLength = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitLength.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var ucs2length_1 = require_ucs2length();
    var error2 = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxLength" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} characters`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxLength", "minLength"],
      type: "string",
      schemaType: "number",
      $data: true,
      error: error2,
      code(cxt) {
        const { keyword, data, schemaCode, it } = cxt;
        const op = keyword === "maxLength" ? codegen_1.operators.GT : codegen_1.operators.LT;
        const len = it.opts.unicode === false ? (0, codegen_1._)`${data}.length` : (0, codegen_1._)`${(0, util_1.useFunc)(cxt.gen, ucs2length_1.default)}(${data})`;
        cxt.fail$data((0, codegen_1._)`${len} ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/pattern.js
var require_pattern = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/pattern.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var util_1 = require_util();
    var codegen_1 = require_codegen();
    var error2 = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must match pattern "${schemaCode}"`,
      params: ({ schemaCode }) => (0, codegen_1._)`{pattern: ${schemaCode}}`
    };
    var def = {
      keyword: "pattern",
      type: "string",
      schemaType: "string",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        const u = it.opts.unicodeRegExp ? "u" : "";
        if ($data) {
          const { regExp } = it.opts.code;
          const regExpCode = regExp.code === "new RegExp" ? (0, codegen_1._)`new RegExp` : (0, util_1.useFunc)(gen, regExp);
          const valid = gen.let("valid");
          gen.try(() => gen.assign(valid, (0, codegen_1._)`${regExpCode}(${schemaCode}, ${u}).test(${data})`), () => gen.assign(valid, false));
          cxt.fail$data((0, codegen_1._)`!${valid}`);
        } else {
          const regExp = (0, code_1.usePattern)(cxt, schema);
          cxt.fail$data((0, codegen_1._)`!${regExp}.test(${data})`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitProperties.js
var require_limitProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error2 = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxProperties" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} properties`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxProperties", "minProperties"],
      type: "object",
      schemaType: "number",
      $data: true,
      error: error2,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        const op = keyword === "maxProperties" ? codegen_1.operators.GT : codegen_1.operators.LT;
        cxt.fail$data((0, codegen_1._)`Object.keys(${data}).length ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/required.js
var require_required = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/required.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error2 = {
      message: ({ params: { missingProperty } }) => (0, codegen_1.str)`must have required property '${missingProperty}'`,
      params: ({ params: { missingProperty } }) => (0, codegen_1._)`{missingProperty: ${missingProperty}}`
    };
    var def = {
      keyword: "required",
      type: "object",
      schemaType: "array",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, schema, schemaCode, data, $data, it } = cxt;
        const { opts } = it;
        if (!$data && schema.length === 0)
          return;
        const useLoop = schema.length >= opts.loopRequired;
        if (it.allErrors)
          allErrorsMode();
        else
          exitOnErrorMode();
        if (opts.strictRequired) {
          const props = cxt.parentSchema.properties;
          const { definedProperties } = cxt.it;
          for (const requiredKey of schema) {
            if ((props === null || props === void 0 ? void 0 : props[requiredKey]) === void 0 && !definedProperties.has(requiredKey)) {
              const schemaPath = it.schemaEnv.baseId + it.errSchemaPath;
              const msg = `required property "${requiredKey}" is not defined at "${schemaPath}" (strictRequired)`;
              (0, util_1.checkStrictMode)(it, msg, it.opts.strictRequired);
            }
          }
        }
        function allErrorsMode() {
          if (useLoop || $data) {
            cxt.block$data(codegen_1.nil, loopAllRequired);
          } else {
            for (const prop of schema) {
              (0, code_1.checkReportMissingProp)(cxt, prop);
            }
          }
        }
        function exitOnErrorMode() {
          const missing = gen.let("missing");
          if (useLoop || $data) {
            const valid = gen.let("valid", true);
            cxt.block$data(valid, () => loopUntilMissing(missing, valid));
            cxt.ok(valid);
          } else {
            gen.if((0, code_1.checkMissingProp)(cxt, schema, missing));
            (0, code_1.reportMissingProp)(cxt, missing);
            gen.else();
          }
        }
        function loopAllRequired() {
          gen.forOf("prop", schemaCode, (prop) => {
            cxt.setParams({ missingProperty: prop });
            gen.if((0, code_1.noPropertyInData)(gen, data, prop, opts.ownProperties), () => cxt.error());
          });
        }
        function loopUntilMissing(missing, valid) {
          cxt.setParams({ missingProperty: missing });
          gen.forOf(missing, schemaCode, () => {
            gen.assign(valid, (0, code_1.propertyInData)(gen, data, missing, opts.ownProperties));
            gen.if((0, codegen_1.not)(valid), () => {
              cxt.error();
              gen.break();
            });
          }, codegen_1.nil);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitItems.js
var require_limitItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error2 = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxItems" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} items`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxItems", "minItems"],
      type: "array",
      schemaType: "number",
      $data: true,
      error: error2,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        const op = keyword === "maxItems" ? codegen_1.operators.GT : codegen_1.operators.LT;
        cxt.fail$data((0, codegen_1._)`${data}.length ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/runtime/equal.js
var require_equal = __commonJS({
  "node_modules/ajv/dist/runtime/equal.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var equal = require_fast_deep_equal();
    equal.code = 'require("ajv/dist/runtime/equal").default';
    exports.default = equal;
  }
});

// node_modules/ajv/dist/vocabularies/validation/uniqueItems.js
var require_uniqueItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/uniqueItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dataType_1 = require_dataType();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error2 = {
      message: ({ params: { i, j } }) => (0, codegen_1.str)`must NOT have duplicate items (items ## ${j} and ${i} are identical)`,
      params: ({ params: { i, j } }) => (0, codegen_1._)`{i: ${i}, j: ${j}}`
    };
    var def = {
      keyword: "uniqueItems",
      type: "array",
      schemaType: "boolean",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, data, $data, schema, parentSchema, schemaCode, it } = cxt;
        if (!$data && !schema)
          return;
        const valid = gen.let("valid");
        const itemTypes = parentSchema.items ? (0, dataType_1.getSchemaTypes)(parentSchema.items) : [];
        cxt.block$data(valid, validateUniqueItems, (0, codegen_1._)`${schemaCode} === false`);
        cxt.ok(valid);
        function validateUniqueItems() {
          const i = gen.let("i", (0, codegen_1._)`${data}.length`);
          const j = gen.let("j");
          cxt.setParams({ i, j });
          gen.assign(valid, true);
          gen.if((0, codegen_1._)`${i} > 1`, () => (canOptimize() ? loopN : loopN2)(i, j));
        }
        function canOptimize() {
          return itemTypes.length > 0 && !itemTypes.some((t) => t === "object" || t === "array");
        }
        function loopN(i, j) {
          const item = gen.name("item");
          const wrongType = (0, dataType_1.checkDataTypes)(itemTypes, item, it.opts.strictNumbers, dataType_1.DataType.Wrong);
          const indices = gen.const("indices", (0, codegen_1._)`{}`);
          gen.for((0, codegen_1._)`;${i}--;`, () => {
            gen.let(item, (0, codegen_1._)`${data}[${i}]`);
            gen.if(wrongType, (0, codegen_1._)`continue`);
            if (itemTypes.length > 1)
              gen.if((0, codegen_1._)`typeof ${item} == "string"`, (0, codegen_1._)`${item} += "_"`);
            gen.if((0, codegen_1._)`typeof ${indices}[${item}] == "number"`, () => {
              gen.assign(j, (0, codegen_1._)`${indices}[${item}]`);
              cxt.error();
              gen.assign(valid, false).break();
            }).code((0, codegen_1._)`${indices}[${item}] = ${i}`);
          });
        }
        function loopN2(i, j) {
          const eql = (0, util_1.useFunc)(gen, equal_1.default);
          const outer = gen.name("outer");
          gen.label(outer).for((0, codegen_1._)`;${i}--;`, () => gen.for((0, codegen_1._)`${j} = ${i}; ${j}--;`, () => gen.if((0, codegen_1._)`${eql}(${data}[${i}], ${data}[${j}])`, () => {
            cxt.error();
            gen.assign(valid, false).break(outer);
          })));
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/const.js
var require_const = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/const.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error2 = {
      message: "must be equal to constant",
      params: ({ schemaCode }) => (0, codegen_1._)`{allowedValue: ${schemaCode}}`
    };
    var def = {
      keyword: "const",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, data, $data, schemaCode, schema } = cxt;
        if ($data || schema && typeof schema == "object") {
          cxt.fail$data((0, codegen_1._)`!${(0, util_1.useFunc)(gen, equal_1.default)}(${data}, ${schemaCode})`);
        } else {
          cxt.fail((0, codegen_1._)`${schema} !== ${data}`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/enum.js
var require_enum = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/enum.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error2 = {
      message: "must be equal to one of the allowed values",
      params: ({ schemaCode }) => (0, codegen_1._)`{allowedValues: ${schemaCode}}`
    };
    var def = {
      keyword: "enum",
      schemaType: "array",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        if (!$data && schema.length === 0)
          throw new Error("enum must have non-empty array");
        const useLoop = schema.length >= it.opts.loopEnum;
        let eql;
        const getEql = () => eql !== null && eql !== void 0 ? eql : eql = (0, util_1.useFunc)(gen, equal_1.default);
        let valid;
        if (useLoop || $data) {
          valid = gen.let("valid");
          cxt.block$data(valid, loopEnum);
        } else {
          if (!Array.isArray(schema))
            throw new Error("ajv implementation error");
          const vSchema = gen.const("vSchema", schemaCode);
          valid = (0, codegen_1.or)(...schema.map((_x, i) => equalCode(vSchema, i)));
        }
        cxt.pass(valid);
        function loopEnum() {
          gen.assign(valid, false);
          gen.forOf("v", schemaCode, (v) => gen.if((0, codegen_1._)`${getEql()}(${data}, ${v})`, () => gen.assign(valid, true).break()));
        }
        function equalCode(vSchema, i) {
          const sch = schema[i];
          return typeof sch === "object" && sch !== null ? (0, codegen_1._)`${getEql()}(${data}, ${vSchema}[${i}])` : (0, codegen_1._)`${data} === ${sch}`;
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/index.js
var require_validation = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var limitNumber_1 = require_limitNumber();
    var multipleOf_1 = require_multipleOf();
    var limitLength_1 = require_limitLength();
    var pattern_1 = require_pattern();
    var limitProperties_1 = require_limitProperties();
    var required_1 = require_required();
    var limitItems_1 = require_limitItems();
    var uniqueItems_1 = require_uniqueItems();
    var const_1 = require_const();
    var enum_1 = require_enum();
    var validation = [
      // number
      limitNumber_1.default,
      multipleOf_1.default,
      // string
      limitLength_1.default,
      pattern_1.default,
      // object
      limitProperties_1.default,
      required_1.default,
      // array
      limitItems_1.default,
      uniqueItems_1.default,
      // any
      { keyword: "type", schemaType: ["string", "array"] },
      { keyword: "nullable", schemaType: "boolean" },
      const_1.default,
      enum_1.default
    ];
    exports.default = validation;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/additionalItems.js
var require_additionalItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/additionalItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateAdditionalItems = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error2 = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "additionalItems",
      type: "array",
      schemaType: ["boolean", "object"],
      before: "uniqueItems",
      error: error2,
      code(cxt) {
        const { parentSchema, it } = cxt;
        const { items } = parentSchema;
        if (!Array.isArray(items)) {
          (0, util_1.checkStrictMode)(it, '"additionalItems" is ignored when "items" is not an array of schemas');
          return;
        }
        validateAdditionalItems(cxt, items);
      }
    };
    function validateAdditionalItems(cxt, items) {
      const { gen, schema, data, keyword, it } = cxt;
      it.items = true;
      const len = gen.const("len", (0, codegen_1._)`${data}.length`);
      if (schema === false) {
        cxt.setParams({ len: items.length });
        cxt.pass((0, codegen_1._)`${len} <= ${items.length}`);
      } else if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
        const valid = gen.var("valid", (0, codegen_1._)`${len} <= ${items.length}`);
        gen.if((0, codegen_1.not)(valid), () => validateItems(valid));
        cxt.ok(valid);
      }
      function validateItems(valid) {
        gen.forRange("i", items.length, len, (i) => {
          cxt.subschema({ keyword, dataProp: i, dataPropType: util_1.Type.Num }, valid);
          if (!it.allErrors)
            gen.if((0, codegen_1.not)(valid), () => gen.break());
        });
      }
    }
    exports.validateAdditionalItems = validateAdditionalItems;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/items.js
var require_items = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/items.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateTuple = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    var def = {
      keyword: "items",
      type: "array",
      schemaType: ["object", "array", "boolean"],
      before: "uniqueItems",
      code(cxt) {
        const { schema, it } = cxt;
        if (Array.isArray(schema))
          return validateTuple(cxt, "additionalItems", schema);
        it.items = true;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        cxt.ok((0, code_1.validateArray)(cxt));
      }
    };
    function validateTuple(cxt, extraItems, schArr = cxt.schema) {
      const { gen, parentSchema, data, keyword, it } = cxt;
      checkStrictTuple(parentSchema);
      if (it.opts.unevaluated && schArr.length && it.items !== true) {
        it.items = util_1.mergeEvaluated.items(gen, schArr.length, it.items);
      }
      const valid = gen.name("valid");
      const len = gen.const("len", (0, codegen_1._)`${data}.length`);
      schArr.forEach((sch, i) => {
        if ((0, util_1.alwaysValidSchema)(it, sch))
          return;
        gen.if((0, codegen_1._)`${len} > ${i}`, () => cxt.subschema({
          keyword,
          schemaProp: i,
          dataProp: i
        }, valid));
        cxt.ok(valid);
      });
      function checkStrictTuple(sch) {
        const { opts, errSchemaPath } = it;
        const l = schArr.length;
        const fullTuple = l === sch.minItems && (l === sch.maxItems || sch[extraItems] === false);
        if (opts.strictTuples && !fullTuple) {
          const msg = `"${keyword}" is ${l}-tuple, but minItems or maxItems/${extraItems} are not specified or different at path "${errSchemaPath}"`;
          (0, util_1.checkStrictMode)(it, msg, opts.strictTuples);
        }
      }
    }
    exports.validateTuple = validateTuple;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/prefixItems.js
var require_prefixItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/prefixItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var items_1 = require_items();
    var def = {
      keyword: "prefixItems",
      type: "array",
      schemaType: ["array"],
      before: "uniqueItems",
      code: (cxt) => (0, items_1.validateTuple)(cxt, "items")
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/items2020.js
var require_items2020 = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/items2020.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    var additionalItems_1 = require_additionalItems();
    var error2 = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "items",
      type: "array",
      schemaType: ["object", "boolean"],
      before: "uniqueItems",
      error: error2,
      code(cxt) {
        const { schema, parentSchema, it } = cxt;
        const { prefixItems } = parentSchema;
        it.items = true;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        if (prefixItems)
          (0, additionalItems_1.validateAdditionalItems)(cxt, prefixItems);
        else
          cxt.ok((0, code_1.validateArray)(cxt));
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/contains.js
var require_contains = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/contains.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error2 = {
      message: ({ params: { min, max } }) => max === void 0 ? (0, codegen_1.str)`must contain at least ${min} valid item(s)` : (0, codegen_1.str)`must contain at least ${min} and no more than ${max} valid item(s)`,
      params: ({ params: { min, max } }) => max === void 0 ? (0, codegen_1._)`{minContains: ${min}}` : (0, codegen_1._)`{minContains: ${min}, maxContains: ${max}}`
    };
    var def = {
      keyword: "contains",
      type: "array",
      schemaType: ["object", "boolean"],
      before: "uniqueItems",
      trackErrors: true,
      error: error2,
      code(cxt) {
        const { gen, schema, parentSchema, data, it } = cxt;
        let min;
        let max;
        const { minContains, maxContains } = parentSchema;
        if (it.opts.next) {
          min = minContains === void 0 ? 1 : minContains;
          max = maxContains;
        } else {
          min = 1;
        }
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        cxt.setParams({ min, max });
        if (max === void 0 && min === 0) {
          (0, util_1.checkStrictMode)(it, `"minContains" == 0 without "maxContains": "contains" keyword ignored`);
          return;
        }
        if (max !== void 0 && min > max) {
          (0, util_1.checkStrictMode)(it, `"minContains" > "maxContains" is always invalid`);
          cxt.fail();
          return;
        }
        if ((0, util_1.alwaysValidSchema)(it, schema)) {
          let cond = (0, codegen_1._)`${len} >= ${min}`;
          if (max !== void 0)
            cond = (0, codegen_1._)`${cond} && ${len} <= ${max}`;
          cxt.pass(cond);
          return;
        }
        it.items = true;
        const valid = gen.name("valid");
        if (max === void 0 && min === 1) {
          validateItems(valid, () => gen.if(valid, () => gen.break()));
        } else if (min === 0) {
          gen.let(valid, true);
          if (max !== void 0)
            gen.if((0, codegen_1._)`${data}.length > 0`, validateItemsWithCount);
        } else {
          gen.let(valid, false);
          validateItemsWithCount();
        }
        cxt.result(valid, () => cxt.reset());
        function validateItemsWithCount() {
          const schValid = gen.name("_valid");
          const count = gen.let("count", 0);
          validateItems(schValid, () => gen.if(schValid, () => checkLimits(count)));
        }
        function validateItems(_valid, block) {
          gen.forRange("i", 0, len, (i) => {
            cxt.subschema({
              keyword: "contains",
              dataProp: i,
              dataPropType: util_1.Type.Num,
              compositeRule: true
            }, _valid);
            block();
          });
        }
        function checkLimits(count) {
          gen.code((0, codegen_1._)`${count}++`);
          if (max === void 0) {
            gen.if((0, codegen_1._)`${count} >= ${min}`, () => gen.assign(valid, true).break());
          } else {
            gen.if((0, codegen_1._)`${count} > ${max}`, () => gen.assign(valid, false).break());
            if (min === 1)
              gen.assign(valid, true);
            else
              gen.if((0, codegen_1._)`${count} >= ${min}`, () => gen.assign(valid, true));
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/dependencies.js
var require_dependencies = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/dependencies.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateSchemaDeps = exports.validatePropertyDeps = exports.error = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    exports.error = {
      message: ({ params: { property, depsCount, deps } }) => {
        const property_ies = depsCount === 1 ? "property" : "properties";
        return (0, codegen_1.str)`must have ${property_ies} ${deps} when property ${property} is present`;
      },
      params: ({ params: { property, depsCount, deps, missingProperty } }) => (0, codegen_1._)`{property: ${property},
    missingProperty: ${missingProperty},
    depsCount: ${depsCount},
    deps: ${deps}}`
      // TODO change to reference
    };
    var def = {
      keyword: "dependencies",
      type: "object",
      schemaType: "object",
      error: exports.error,
      code(cxt) {
        const [propDeps, schDeps] = splitDependencies(cxt);
        validatePropertyDeps(cxt, propDeps);
        validateSchemaDeps(cxt, schDeps);
      }
    };
    function splitDependencies({ schema }) {
      const propertyDeps = {};
      const schemaDeps = {};
      for (const key in schema) {
        if (key === "__proto__")
          continue;
        const deps = Array.isArray(schema[key]) ? propertyDeps : schemaDeps;
        deps[key] = schema[key];
      }
      return [propertyDeps, schemaDeps];
    }
    function validatePropertyDeps(cxt, propertyDeps = cxt.schema) {
      const { gen, data, it } = cxt;
      if (Object.keys(propertyDeps).length === 0)
        return;
      const missing = gen.let("missing");
      for (const prop in propertyDeps) {
        const deps = propertyDeps[prop];
        if (deps.length === 0)
          continue;
        const hasProperty = (0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties);
        cxt.setParams({
          property: prop,
          depsCount: deps.length,
          deps: deps.join(", ")
        });
        if (it.allErrors) {
          gen.if(hasProperty, () => {
            for (const depProp of deps) {
              (0, code_1.checkReportMissingProp)(cxt, depProp);
            }
          });
        } else {
          gen.if((0, codegen_1._)`${hasProperty} && (${(0, code_1.checkMissingProp)(cxt, deps, missing)})`);
          (0, code_1.reportMissingProp)(cxt, missing);
          gen.else();
        }
      }
    }
    exports.validatePropertyDeps = validatePropertyDeps;
    function validateSchemaDeps(cxt, schemaDeps = cxt.schema) {
      const { gen, data, keyword, it } = cxt;
      const valid = gen.name("valid");
      for (const prop in schemaDeps) {
        if ((0, util_1.alwaysValidSchema)(it, schemaDeps[prop]))
          continue;
        gen.if(
          (0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties),
          () => {
            const schCxt = cxt.subschema({ keyword, schemaProp: prop }, valid);
            cxt.mergeValidEvaluated(schCxt, valid);
          },
          () => gen.var(valid, true)
          // TODO var
        );
        cxt.ok(valid);
      }
    }
    exports.validateSchemaDeps = validateSchemaDeps;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/propertyNames.js
var require_propertyNames = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/propertyNames.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error2 = {
      message: "property name must be valid",
      params: ({ params }) => (0, codegen_1._)`{propertyName: ${params.propertyName}}`
    };
    var def = {
      keyword: "propertyNames",
      type: "object",
      schemaType: ["object", "boolean"],
      error: error2,
      code(cxt) {
        const { gen, schema, data, it } = cxt;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        const valid = gen.name("valid");
        gen.forIn("key", data, (key) => {
          cxt.setParams({ propertyName: key });
          cxt.subschema({
            keyword: "propertyNames",
            data: key,
            dataTypes: ["string"],
            propertyName: key,
            compositeRule: true
          }, valid);
          gen.if((0, codegen_1.not)(valid), () => {
            cxt.error(true);
            if (!it.allErrors)
              gen.break();
          });
        });
        cxt.ok(valid);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/additionalProperties.js
var require_additionalProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/additionalProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var util_1 = require_util();
    var error2 = {
      message: "must NOT have additional properties",
      params: ({ params }) => (0, codegen_1._)`{additionalProperty: ${params.additionalProperty}}`
    };
    var def = {
      keyword: "additionalProperties",
      type: ["object"],
      schemaType: ["boolean", "object"],
      allowUndefined: true,
      trackErrors: true,
      error: error2,
      code(cxt) {
        const { gen, schema, parentSchema, data, errsCount, it } = cxt;
        if (!errsCount)
          throw new Error("ajv implementation error");
        const { allErrors, opts } = it;
        it.props = true;
        if (opts.removeAdditional !== "all" && (0, util_1.alwaysValidSchema)(it, schema))
          return;
        const props = (0, code_1.allSchemaProperties)(parentSchema.properties);
        const patProps = (0, code_1.allSchemaProperties)(parentSchema.patternProperties);
        checkAdditionalProperties();
        cxt.ok((0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
        function checkAdditionalProperties() {
          gen.forIn("key", data, (key) => {
            if (!props.length && !patProps.length)
              additionalPropertyCode(key);
            else
              gen.if(isAdditional(key), () => additionalPropertyCode(key));
          });
        }
        function isAdditional(key) {
          let definedProp;
          if (props.length > 8) {
            const propsSchema = (0, util_1.schemaRefOrVal)(it, parentSchema.properties, "properties");
            definedProp = (0, code_1.isOwnProperty)(gen, propsSchema, key);
          } else if (props.length) {
            definedProp = (0, codegen_1.or)(...props.map((p) => (0, codegen_1._)`${key} === ${p}`));
          } else {
            definedProp = codegen_1.nil;
          }
          if (patProps.length) {
            definedProp = (0, codegen_1.or)(definedProp, ...patProps.map((p) => (0, codegen_1._)`${(0, code_1.usePattern)(cxt, p)}.test(${key})`));
          }
          return (0, codegen_1.not)(definedProp);
        }
        function deleteAdditional(key) {
          gen.code((0, codegen_1._)`delete ${data}[${key}]`);
        }
        function additionalPropertyCode(key) {
          if (opts.removeAdditional === "all" || opts.removeAdditional && schema === false) {
            deleteAdditional(key);
            return;
          }
          if (schema === false) {
            cxt.setParams({ additionalProperty: key });
            cxt.error();
            if (!allErrors)
              gen.break();
            return;
          }
          if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
            const valid = gen.name("valid");
            if (opts.removeAdditional === "failing") {
              applyAdditionalSchema(key, valid, false);
              gen.if((0, codegen_1.not)(valid), () => {
                cxt.reset();
                deleteAdditional(key);
              });
            } else {
              applyAdditionalSchema(key, valid);
              if (!allErrors)
                gen.if((0, codegen_1.not)(valid), () => gen.break());
            }
          }
        }
        function applyAdditionalSchema(key, valid, errors) {
          const subschema = {
            keyword: "additionalProperties",
            dataProp: key,
            dataPropType: util_1.Type.Str
          };
          if (errors === false) {
            Object.assign(subschema, {
              compositeRule: true,
              createErrors: false,
              allErrors: false
            });
          }
          cxt.subschema(subschema, valid);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/properties.js
var require_properties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/properties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var validate_1 = require_validate();
    var code_1 = require_code2();
    var util_1 = require_util();
    var additionalProperties_1 = require_additionalProperties();
    var def = {
      keyword: "properties",
      type: "object",
      schemaType: "object",
      code(cxt) {
        const { gen, schema, parentSchema, data, it } = cxt;
        if (it.opts.removeAdditional === "all" && parentSchema.additionalProperties === void 0) {
          additionalProperties_1.default.code(new validate_1.KeywordCxt(it, additionalProperties_1.default, "additionalProperties"));
        }
        const allProps = (0, code_1.allSchemaProperties)(schema);
        for (const prop of allProps) {
          it.definedProperties.add(prop);
        }
        if (it.opts.unevaluated && allProps.length && it.props !== true) {
          it.props = util_1.mergeEvaluated.props(gen, (0, util_1.toHash)(allProps), it.props);
        }
        const properties = allProps.filter((p) => !(0, util_1.alwaysValidSchema)(it, schema[p]));
        if (properties.length === 0)
          return;
        const valid = gen.name("valid");
        for (const prop of properties) {
          if (hasDefault(prop)) {
            applyPropertySchema(prop);
          } else {
            gen.if((0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties));
            applyPropertySchema(prop);
            if (!it.allErrors)
              gen.else().var(valid, true);
            gen.endIf();
          }
          cxt.it.definedProperties.add(prop);
          cxt.ok(valid);
        }
        function hasDefault(prop) {
          return it.opts.useDefaults && !it.compositeRule && schema[prop].default !== void 0;
        }
        function applyPropertySchema(prop) {
          cxt.subschema({
            keyword: "properties",
            schemaProp: prop,
            dataProp: prop
          }, valid);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/patternProperties.js
var require_patternProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/patternProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var util_2 = require_util();
    var def = {
      keyword: "patternProperties",
      type: "object",
      schemaType: "object",
      code(cxt) {
        const { gen, schema, data, parentSchema, it } = cxt;
        const { opts } = it;
        const patterns = (0, code_1.allSchemaProperties)(schema);
        const alwaysValidPatterns = patterns.filter((p) => (0, util_1.alwaysValidSchema)(it, schema[p]));
        if (patterns.length === 0 || alwaysValidPatterns.length === patterns.length && (!it.opts.unevaluated || it.props === true)) {
          return;
        }
        const checkProperties = opts.strictSchema && !opts.allowMatchingProperties && parentSchema.properties;
        const valid = gen.name("valid");
        if (it.props !== true && !(it.props instanceof codegen_1.Name)) {
          it.props = (0, util_2.evaluatedPropsToName)(gen, it.props);
        }
        const { props } = it;
        validatePatternProperties();
        function validatePatternProperties() {
          for (const pat of patterns) {
            if (checkProperties)
              checkMatchingProperties(pat);
            if (it.allErrors) {
              validateProperties(pat);
            } else {
              gen.var(valid, true);
              validateProperties(pat);
              gen.if(valid);
            }
          }
        }
        function checkMatchingProperties(pat) {
          for (const prop in checkProperties) {
            if (new RegExp(pat).test(prop)) {
              (0, util_1.checkStrictMode)(it, `property ${prop} matches pattern ${pat} (use allowMatchingProperties)`);
            }
          }
        }
        function validateProperties(pat) {
          gen.forIn("key", data, (key) => {
            gen.if((0, codegen_1._)`${(0, code_1.usePattern)(cxt, pat)}.test(${key})`, () => {
              const alwaysValid = alwaysValidPatterns.includes(pat);
              if (!alwaysValid) {
                cxt.subschema({
                  keyword: "patternProperties",
                  schemaProp: pat,
                  dataProp: key,
                  dataPropType: util_2.Type.Str
                }, valid);
              }
              if (it.opts.unevaluated && props !== true) {
                gen.assign((0, codegen_1._)`${props}[${key}]`, true);
              } else if (!alwaysValid && !it.allErrors) {
                gen.if((0, codegen_1.not)(valid), () => gen.break());
              }
            });
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/not.js
var require_not = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/not.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: "not",
      schemaType: ["object", "boolean"],
      trackErrors: true,
      code(cxt) {
        const { gen, schema, it } = cxt;
        if ((0, util_1.alwaysValidSchema)(it, schema)) {
          cxt.fail();
          return;
        }
        const valid = gen.name("valid");
        cxt.subschema({
          keyword: "not",
          compositeRule: true,
          createErrors: false,
          allErrors: false
        }, valid);
        cxt.failResult(valid, () => cxt.reset(), () => cxt.error());
      },
      error: { message: "must NOT be valid" }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/anyOf.js
var require_anyOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/anyOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var def = {
      keyword: "anyOf",
      schemaType: "array",
      trackErrors: true,
      code: code_1.validateUnion,
      error: { message: "must match a schema in anyOf" }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/oneOf.js
var require_oneOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/oneOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error2 = {
      message: "must match exactly one schema in oneOf",
      params: ({ params }) => (0, codegen_1._)`{passingSchemas: ${params.passing}}`
    };
    var def = {
      keyword: "oneOf",
      schemaType: "array",
      trackErrors: true,
      error: error2,
      code(cxt) {
        const { gen, schema, parentSchema, it } = cxt;
        if (!Array.isArray(schema))
          throw new Error("ajv implementation error");
        if (it.opts.discriminator && parentSchema.discriminator)
          return;
        const schArr = schema;
        const valid = gen.let("valid", false);
        const passing = gen.let("passing", null);
        const schValid = gen.name("_valid");
        cxt.setParams({ passing });
        gen.block(validateOneOf);
        cxt.result(valid, () => cxt.reset(), () => cxt.error(true));
        function validateOneOf() {
          schArr.forEach((sch, i) => {
            let schCxt;
            if ((0, util_1.alwaysValidSchema)(it, sch)) {
              gen.var(schValid, true);
            } else {
              schCxt = cxt.subschema({
                keyword: "oneOf",
                schemaProp: i,
                compositeRule: true
              }, schValid);
            }
            if (i > 0) {
              gen.if((0, codegen_1._)`${schValid} && ${valid}`).assign(valid, false).assign(passing, (0, codegen_1._)`[${passing}, ${i}]`).else();
            }
            gen.if(schValid, () => {
              gen.assign(valid, true);
              gen.assign(passing, i);
              if (schCxt)
                cxt.mergeEvaluated(schCxt, codegen_1.Name);
            });
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/allOf.js
var require_allOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/allOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: "allOf",
      schemaType: "array",
      code(cxt) {
        const { gen, schema, it } = cxt;
        if (!Array.isArray(schema))
          throw new Error("ajv implementation error");
        const valid = gen.name("valid");
        schema.forEach((sch, i) => {
          if ((0, util_1.alwaysValidSchema)(it, sch))
            return;
          const schCxt = cxt.subschema({ keyword: "allOf", schemaProp: i }, valid);
          cxt.ok(valid);
          cxt.mergeEvaluated(schCxt);
        });
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/if.js
var require_if = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/if.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error2 = {
      message: ({ params }) => (0, codegen_1.str)`must match "${params.ifClause}" schema`,
      params: ({ params }) => (0, codegen_1._)`{failingKeyword: ${params.ifClause}}`
    };
    var def = {
      keyword: "if",
      schemaType: ["object", "boolean"],
      trackErrors: true,
      error: error2,
      code(cxt) {
        const { gen, parentSchema, it } = cxt;
        if (parentSchema.then === void 0 && parentSchema.else === void 0) {
          (0, util_1.checkStrictMode)(it, '"if" without "then" and "else" is ignored');
        }
        const hasThen = hasSchema(it, "then");
        const hasElse = hasSchema(it, "else");
        if (!hasThen && !hasElse)
          return;
        const valid = gen.let("valid", true);
        const schValid = gen.name("_valid");
        validateIf();
        cxt.reset();
        if (hasThen && hasElse) {
          const ifClause = gen.let("ifClause");
          cxt.setParams({ ifClause });
          gen.if(schValid, validateClause("then", ifClause), validateClause("else", ifClause));
        } else if (hasThen) {
          gen.if(schValid, validateClause("then"));
        } else {
          gen.if((0, codegen_1.not)(schValid), validateClause("else"));
        }
        cxt.pass(valid, () => cxt.error(true));
        function validateIf() {
          const schCxt = cxt.subschema({
            keyword: "if",
            compositeRule: true,
            createErrors: false,
            allErrors: false
          }, schValid);
          cxt.mergeEvaluated(schCxt);
        }
        function validateClause(keyword, ifClause) {
          return () => {
            const schCxt = cxt.subschema({ keyword }, schValid);
            gen.assign(valid, schValid);
            cxt.mergeValidEvaluated(schCxt, valid);
            if (ifClause)
              gen.assign(ifClause, (0, codegen_1._)`${keyword}`);
            else
              cxt.setParams({ ifClause: keyword });
          };
        }
      }
    };
    function hasSchema(it, keyword) {
      const schema = it.schema[keyword];
      return schema !== void 0 && !(0, util_1.alwaysValidSchema)(it, schema);
    }
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/thenElse.js
var require_thenElse = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/thenElse.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: ["then", "else"],
      schemaType: ["object", "boolean"],
      code({ keyword, parentSchema, it }) {
        if (parentSchema.if === void 0)
          (0, util_1.checkStrictMode)(it, `"${keyword}" without "if" is ignored`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/index.js
var require_applicator = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var additionalItems_1 = require_additionalItems();
    var prefixItems_1 = require_prefixItems();
    var items_1 = require_items();
    var items2020_1 = require_items2020();
    var contains_1 = require_contains();
    var dependencies_1 = require_dependencies();
    var propertyNames_1 = require_propertyNames();
    var additionalProperties_1 = require_additionalProperties();
    var properties_1 = require_properties();
    var patternProperties_1 = require_patternProperties();
    var not_1 = require_not();
    var anyOf_1 = require_anyOf();
    var oneOf_1 = require_oneOf();
    var allOf_1 = require_allOf();
    var if_1 = require_if();
    var thenElse_1 = require_thenElse();
    function getApplicator(draft2020 = false) {
      const applicator = [
        // any
        not_1.default,
        anyOf_1.default,
        oneOf_1.default,
        allOf_1.default,
        if_1.default,
        thenElse_1.default,
        // object
        propertyNames_1.default,
        additionalProperties_1.default,
        dependencies_1.default,
        properties_1.default,
        patternProperties_1.default
      ];
      if (draft2020)
        applicator.push(prefixItems_1.default, items2020_1.default);
      else
        applicator.push(additionalItems_1.default, items_1.default);
      applicator.push(contains_1.default);
      return applicator;
    }
    exports.default = getApplicator;
  }
});

// node_modules/ajv/dist/vocabularies/format/format.js
var require_format = __commonJS({
  "node_modules/ajv/dist/vocabularies/format/format.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error2 = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must match format "${schemaCode}"`,
      params: ({ schemaCode }) => (0, codegen_1._)`{format: ${schemaCode}}`
    };
    var def = {
      keyword: "format",
      type: ["number", "string"],
      schemaType: "string",
      $data: true,
      error: error2,
      code(cxt, ruleType) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        const { opts, errSchemaPath, schemaEnv, self } = it;
        if (!opts.validateFormats)
          return;
        if ($data)
          validate$DataFormat();
        else
          validateFormat();
        function validate$DataFormat() {
          const fmts = gen.scopeValue("formats", {
            ref: self.formats,
            code: opts.code.formats
          });
          const fDef = gen.const("fDef", (0, codegen_1._)`${fmts}[${schemaCode}]`);
          const fType = gen.let("fType");
          const format = gen.let("format");
          gen.if((0, codegen_1._)`typeof ${fDef} == "object" && !(${fDef} instanceof RegExp)`, () => gen.assign(fType, (0, codegen_1._)`${fDef}.type || "string"`).assign(format, (0, codegen_1._)`${fDef}.validate`), () => gen.assign(fType, (0, codegen_1._)`"string"`).assign(format, fDef));
          cxt.fail$data((0, codegen_1.or)(unknownFmt(), invalidFmt()));
          function unknownFmt() {
            if (opts.strictSchema === false)
              return codegen_1.nil;
            return (0, codegen_1._)`${schemaCode} && !${format}`;
          }
          function invalidFmt() {
            const callFormat = schemaEnv.$async ? (0, codegen_1._)`(${fDef}.async ? await ${format}(${data}) : ${format}(${data}))` : (0, codegen_1._)`${format}(${data})`;
            const validData = (0, codegen_1._)`(typeof ${format} == "function" ? ${callFormat} : ${format}.test(${data}))`;
            return (0, codegen_1._)`${format} && ${format} !== true && ${fType} === ${ruleType} && !${validData}`;
          }
        }
        function validateFormat() {
          const formatDef = self.formats[schema];
          if (!formatDef) {
            unknownFormat();
            return;
          }
          if (formatDef === true)
            return;
          const [fmtType, format, fmtRef] = getFormat(formatDef);
          if (fmtType === ruleType)
            cxt.pass(validCondition());
          function unknownFormat() {
            if (opts.strictSchema === false) {
              self.logger.warn(unknownMsg());
              return;
            }
            throw new Error(unknownMsg());
            function unknownMsg() {
              return `unknown format "${schema}" ignored in schema at path "${errSchemaPath}"`;
            }
          }
          function getFormat(fmtDef) {
            const code = fmtDef instanceof RegExp ? (0, codegen_1.regexpCode)(fmtDef) : opts.code.formats ? (0, codegen_1._)`${opts.code.formats}${(0, codegen_1.getProperty)(schema)}` : void 0;
            const fmt = gen.scopeValue("formats", { key: schema, ref: fmtDef, code });
            if (typeof fmtDef == "object" && !(fmtDef instanceof RegExp)) {
              return [fmtDef.type || "string", fmtDef.validate, (0, codegen_1._)`${fmt}.validate`];
            }
            return ["string", fmtDef, fmt];
          }
          function validCondition() {
            if (typeof formatDef == "object" && !(formatDef instanceof RegExp) && formatDef.async) {
              if (!schemaEnv.$async)
                throw new Error("async format in sync schema");
              return (0, codegen_1._)`await ${fmtRef}(${data})`;
            }
            return typeof format == "function" ? (0, codegen_1._)`${fmtRef}(${data})` : (0, codegen_1._)`${fmtRef}.test(${data})`;
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/format/index.js
var require_format2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/format/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var format_1 = require_format();
    var format = [format_1.default];
    exports.default = format;
  }
});

// node_modules/ajv/dist/vocabularies/metadata.js
var require_metadata = __commonJS({
  "node_modules/ajv/dist/vocabularies/metadata.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.contentVocabulary = exports.metadataVocabulary = void 0;
    exports.metadataVocabulary = [
      "title",
      "description",
      "default",
      "deprecated",
      "readOnly",
      "writeOnly",
      "examples"
    ];
    exports.contentVocabulary = [
      "contentMediaType",
      "contentEncoding",
      "contentSchema"
    ];
  }
});

// node_modules/ajv/dist/vocabularies/draft7.js
var require_draft7 = __commonJS({
  "node_modules/ajv/dist/vocabularies/draft7.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var core_1 = require_core2();
    var validation_1 = require_validation();
    var applicator_1 = require_applicator();
    var format_1 = require_format2();
    var metadata_1 = require_metadata();
    var draft7Vocabularies = [
      core_1.default,
      validation_1.default,
      (0, applicator_1.default)(),
      format_1.default,
      metadata_1.metadataVocabulary,
      metadata_1.contentVocabulary
    ];
    exports.default = draft7Vocabularies;
  }
});

// node_modules/ajv/dist/vocabularies/discriminator/types.js
var require_types = __commonJS({
  "node_modules/ajv/dist/vocabularies/discriminator/types.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.DiscrError = void 0;
    var DiscrError;
    (function(DiscrError2) {
      DiscrError2["Tag"] = "tag";
      DiscrError2["Mapping"] = "mapping";
    })(DiscrError || (exports.DiscrError = DiscrError = {}));
  }
});

// node_modules/ajv/dist/vocabularies/discriminator/index.js
var require_discriminator = __commonJS({
  "node_modules/ajv/dist/vocabularies/discriminator/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var types_1 = require_types();
    var compile_1 = require_compile();
    var ref_error_1 = require_ref_error();
    var util_1 = require_util();
    var error2 = {
      message: ({ params: { discrError, tagName } }) => discrError === types_1.DiscrError.Tag ? `tag "${tagName}" must be string` : `value of tag "${tagName}" must be in oneOf`,
      params: ({ params: { discrError, tag, tagName } }) => (0, codegen_1._)`{error: ${discrError}, tag: ${tagName}, tagValue: ${tag}}`
    };
    var def = {
      keyword: "discriminator",
      type: "object",
      schemaType: "object",
      error: error2,
      code(cxt) {
        const { gen, data, schema, parentSchema, it } = cxt;
        const { oneOf } = parentSchema;
        if (!it.opts.discriminator) {
          throw new Error("discriminator: requires discriminator option");
        }
        const tagName = schema.propertyName;
        if (typeof tagName != "string")
          throw new Error("discriminator: requires propertyName");
        if (schema.mapping)
          throw new Error("discriminator: mapping is not supported");
        if (!oneOf)
          throw new Error("discriminator: requires oneOf keyword");
        const valid = gen.let("valid", false);
        const tag = gen.const("tag", (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(tagName)}`);
        gen.if((0, codegen_1._)`typeof ${tag} == "string"`, () => validateMapping(), () => cxt.error(false, { discrError: types_1.DiscrError.Tag, tag, tagName }));
        cxt.ok(valid);
        function validateMapping() {
          const mapping = getMapping();
          gen.if(false);
          for (const tagValue in mapping) {
            gen.elseIf((0, codegen_1._)`${tag} === ${tagValue}`);
            gen.assign(valid, applyTagSchema(mapping[tagValue]));
          }
          gen.else();
          cxt.error(false, { discrError: types_1.DiscrError.Mapping, tag, tagName });
          gen.endIf();
        }
        function applyTagSchema(schemaProp) {
          const _valid = gen.name("valid");
          const schCxt = cxt.subschema({ keyword: "oneOf", schemaProp }, _valid);
          cxt.mergeEvaluated(schCxt, codegen_1.Name);
          return _valid;
        }
        function getMapping() {
          var _a;
          const oneOfMapping = {};
          const topRequired = hasRequired(parentSchema);
          let tagRequired = true;
          for (let i = 0; i < oneOf.length; i++) {
            let sch = oneOf[i];
            if ((sch === null || sch === void 0 ? void 0 : sch.$ref) && !(0, util_1.schemaHasRulesButRef)(sch, it.self.RULES)) {
              const ref = sch.$ref;
              sch = compile_1.resolveRef.call(it.self, it.schemaEnv.root, it.baseId, ref);
              if (sch instanceof compile_1.SchemaEnv)
                sch = sch.schema;
              if (sch === void 0)
                throw new ref_error_1.default(it.opts.uriResolver, it.baseId, ref);
            }
            const propSch = (_a = sch === null || sch === void 0 ? void 0 : sch.properties) === null || _a === void 0 ? void 0 : _a[tagName];
            if (typeof propSch != "object") {
              throw new Error(`discriminator: oneOf subschemas (or referenced schemas) must have "properties/${tagName}"`);
            }
            tagRequired = tagRequired && (topRequired || hasRequired(sch));
            addMappings(propSch, i);
          }
          if (!tagRequired)
            throw new Error(`discriminator: "${tagName}" must be required`);
          return oneOfMapping;
          function hasRequired({ required: required2 }) {
            return Array.isArray(required2) && required2.includes(tagName);
          }
          function addMappings(sch, i) {
            if (sch.const) {
              addMapping(sch.const, i);
            } else if (sch.enum) {
              for (const tagValue of sch.enum) {
                addMapping(tagValue, i);
              }
            } else {
              throw new Error(`discriminator: "properties/${tagName}" must have "const" or "enum"`);
            }
          }
          function addMapping(tagValue, i) {
            if (typeof tagValue != "string" || tagValue in oneOfMapping) {
              throw new Error(`discriminator: "${tagName}" values must be unique strings`);
            }
            oneOfMapping[tagValue] = i;
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/refs/json-schema-draft-07.json
var require_json_schema_draft_07 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-draft-07.json"(exports, module) {
    module.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "http://json-schema.org/draft-07/schema#",
      title: "Core schema meta-schema",
      definitions: {
        schemaArray: {
          type: "array",
          minItems: 1,
          items: { $ref: "#" }
        },
        nonNegativeInteger: {
          type: "integer",
          minimum: 0
        },
        nonNegativeIntegerDefault0: {
          allOf: [{ $ref: "#/definitions/nonNegativeInteger" }, { default: 0 }]
        },
        simpleTypes: {
          enum: ["array", "boolean", "integer", "null", "number", "object", "string"]
        },
        stringArray: {
          type: "array",
          items: { type: "string" },
          uniqueItems: true,
          default: []
        }
      },
      type: ["object", "boolean"],
      properties: {
        $id: {
          type: "string",
          format: "uri-reference"
        },
        $schema: {
          type: "string",
          format: "uri"
        },
        $ref: {
          type: "string",
          format: "uri-reference"
        },
        $comment: {
          type: "string"
        },
        title: {
          type: "string"
        },
        description: {
          type: "string"
        },
        default: true,
        readOnly: {
          type: "boolean",
          default: false
        },
        examples: {
          type: "array",
          items: true
        },
        multipleOf: {
          type: "number",
          exclusiveMinimum: 0
        },
        maximum: {
          type: "number"
        },
        exclusiveMaximum: {
          type: "number"
        },
        minimum: {
          type: "number"
        },
        exclusiveMinimum: {
          type: "number"
        },
        maxLength: { $ref: "#/definitions/nonNegativeInteger" },
        minLength: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        pattern: {
          type: "string",
          format: "regex"
        },
        additionalItems: { $ref: "#" },
        items: {
          anyOf: [{ $ref: "#" }, { $ref: "#/definitions/schemaArray" }],
          default: true
        },
        maxItems: { $ref: "#/definitions/nonNegativeInteger" },
        minItems: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        uniqueItems: {
          type: "boolean",
          default: false
        },
        contains: { $ref: "#" },
        maxProperties: { $ref: "#/definitions/nonNegativeInteger" },
        minProperties: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        required: { $ref: "#/definitions/stringArray" },
        additionalProperties: { $ref: "#" },
        definitions: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        properties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        patternProperties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          propertyNames: { format: "regex" },
          default: {}
        },
        dependencies: {
          type: "object",
          additionalProperties: {
            anyOf: [{ $ref: "#" }, { $ref: "#/definitions/stringArray" }]
          }
        },
        propertyNames: { $ref: "#" },
        const: true,
        enum: {
          type: "array",
          items: true,
          minItems: 1,
          uniqueItems: true
        },
        type: {
          anyOf: [
            { $ref: "#/definitions/simpleTypes" },
            {
              type: "array",
              items: { $ref: "#/definitions/simpleTypes" },
              minItems: 1,
              uniqueItems: true
            }
          ]
        },
        format: { type: "string" },
        contentMediaType: { type: "string" },
        contentEncoding: { type: "string" },
        if: { $ref: "#" },
        then: { $ref: "#" },
        else: { $ref: "#" },
        allOf: { $ref: "#/definitions/schemaArray" },
        anyOf: { $ref: "#/definitions/schemaArray" },
        oneOf: { $ref: "#/definitions/schemaArray" },
        not: { $ref: "#" }
      },
      default: true
    };
  }
});

// node_modules/ajv/dist/ajv.js
var require_ajv = __commonJS({
  "node_modules/ajv/dist/ajv.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.MissingRefError = exports.ValidationError = exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = exports.Ajv = void 0;
    var core_1 = require_core();
    var draft7_1 = require_draft7();
    var discriminator_1 = require_discriminator();
    var draft7MetaSchema = require_json_schema_draft_07();
    var META_SUPPORT_DATA = ["/properties"];
    var META_SCHEMA_ID = "http://json-schema.org/draft-07/schema";
    var Ajv2 = class extends core_1.default {
      _addVocabularies() {
        super._addVocabularies();
        draft7_1.default.forEach((v) => this.addVocabulary(v));
        if (this.opts.discriminator)
          this.addKeyword(discriminator_1.default);
      }
      _addDefaultMetaSchema() {
        super._addDefaultMetaSchema();
        if (!this.opts.meta)
          return;
        const metaSchema = this.opts.$data ? this.$dataMetaSchema(draft7MetaSchema, META_SUPPORT_DATA) : draft7MetaSchema;
        this.addMetaSchema(metaSchema, META_SCHEMA_ID, false);
        this.refs["http://json-schema.org/schema"] = META_SCHEMA_ID;
      }
      defaultMeta() {
        return this.opts.defaultMeta = super.defaultMeta() || (this.getSchema(META_SCHEMA_ID) ? META_SCHEMA_ID : void 0);
      }
    };
    exports.Ajv = Ajv2;
    module.exports = exports = Ajv2;
    module.exports.Ajv = Ajv2;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = Ajv2;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var validation_error_1 = require_validation_error();
    Object.defineProperty(exports, "ValidationError", { enumerable: true, get: function() {
      return validation_error_1.default;
    } });
    var ref_error_1 = require_ref_error();
    Object.defineProperty(exports, "MissingRefError", { enumerable: true, get: function() {
      return ref_error_1.default;
    } });
  }
});

// node_modules/ajv-formats/dist/formats.js
var require_formats = __commonJS({
  "node_modules/ajv-formats/dist/formats.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.formatNames = exports.fastFormats = exports.fullFormats = void 0;
    function fmtDef(validate, compare) {
      return { validate, compare };
    }
    exports.fullFormats = {
      // date: http://tools.ietf.org/html/rfc3339#section-5.6
      date: fmtDef(date3, compareDate),
      // date-time: http://tools.ietf.org/html/rfc3339#section-5.6
      time: fmtDef(getTime(true), compareTime),
      "date-time": fmtDef(getDateTime(true), compareDateTime),
      "iso-time": fmtDef(getTime(), compareIsoTime),
      "iso-date-time": fmtDef(getDateTime(), compareIsoDateTime),
      // duration: https://tools.ietf.org/html/rfc3339#appendix-A
      duration: /^P(?!$)((\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?|(\d+W)?)$/,
      uri,
      "uri-reference": /^(?:[a-z][a-z0-9+\-.]*:)?(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'"()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i,
      // uri-template: https://tools.ietf.org/html/rfc6570
      "uri-template": /^(?:(?:[^\x00-\x20"'<>%\\^`{|}]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?)*\})*$/i,
      // For the source: https://gist.github.com/dperini/729294
      // For test cases: https://mathiasbynens.be/demo/url-regex
      url: /^(?:https?|ftp):\/\/(?:\S+(?::\S*)?@)?(?:(?!(?:10|127)(?:\.\d{1,3}){3})(?!(?:169\.254|192\.168)(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z0-9\u{00a1}-\u{ffff}]+-)*[a-z0-9\u{00a1}-\u{ffff}]+)(?:\.(?:[a-z0-9\u{00a1}-\u{ffff}]+-)*[a-z0-9\u{00a1}-\u{ffff}]+)*(?:\.(?:[a-z\u{00a1}-\u{ffff}]{2,})))(?::\d{2,5})?(?:\/[^\s]*)?$/iu,
      email: /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i,
      hostname: /^(?=.{1,253}\.?$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[-0-9a-z]{0,61}[0-9a-z])?)*\.?$/i,
      // optimized https://www.safaribooksonline.com/library/view/regular-expressions-cookbook/9780596802837/ch07s16.html
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/,
      ipv6: /^((([0-9a-f]{1,4}:){7}([0-9a-f]{1,4}|:))|(([0-9a-f]{1,4}:){6}(:[0-9a-f]{1,4}|((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){5}(((:[0-9a-f]{1,4}){1,2})|:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){4}(((:[0-9a-f]{1,4}){1,3})|((:[0-9a-f]{1,4})?:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){3}(((:[0-9a-f]{1,4}){1,4})|((:[0-9a-f]{1,4}){0,2}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){2}(((:[0-9a-f]{1,4}){1,5})|((:[0-9a-f]{1,4}){0,3}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){1}(((:[0-9a-f]{1,4}){1,6})|((:[0-9a-f]{1,4}){0,4}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(:(((:[0-9a-f]{1,4}){1,7})|((:[0-9a-f]{1,4}){0,5}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))$/i,
      regex,
      // uuid: http://tools.ietf.org/html/rfc4122
      uuid: /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
      // JSON-pointer: https://tools.ietf.org/html/rfc6901
      // uri fragment: https://tools.ietf.org/html/rfc3986#appendix-A
      "json-pointer": /^(?:\/(?:[^~/]|~0|~1)*)*$/,
      "json-pointer-uri-fragment": /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i,
      // relative JSON-pointer: http://tools.ietf.org/html/draft-luff-relative-json-pointer-00
      "relative-json-pointer": /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/,
      // the following formats are used by the openapi specification: https://spec.openapis.org/oas/v3.0.0#data-types
      // byte: https://github.com/miguelmota/is-base64
      byte,
      // signed 32 bit integer
      int32: { type: "number", validate: validateInt32 },
      // signed 64 bit integer
      int64: { type: "number", validate: validateInt64 },
      // C-type float
      float: { type: "number", validate: validateNumber },
      // C-type double
      double: { type: "number", validate: validateNumber },
      // hint to the UI to hide input strings
      password: true,
      // unchecked string payload
      binary: true
    };
    exports.fastFormats = {
      ...exports.fullFormats,
      date: fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\d$/, compareDate),
      time: fmtDef(/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i, compareTime),
      "date-time": fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\dt(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i, compareDateTime),
      "iso-time": fmtDef(/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i, compareIsoTime),
      "iso-date-time": fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\d[t\s](?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i, compareIsoDateTime),
      // uri: https://github.com/mafintosh/is-my-json-valid/blob/master/formats.js
      uri: /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/)?[^\s]*$/i,
      "uri-reference": /^(?:(?:[a-z][a-z0-9+\-.]*:)?\/?\/)?(?:[^\\\s#][^\s#]*)?(?:#[^\\\s]*)?$/i,
      // email (sources from jsen validator):
      // http://stackoverflow.com/questions/201323/using-a-regular-expression-to-validate-an-email-address#answer-8829363
      // http://www.w3.org/TR/html5/forms.html#valid-e-mail-address (search for 'wilful violation')
      email: /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i
    };
    exports.formatNames = Object.keys(exports.fullFormats);
    function isLeapYear(year) {
      return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }
    var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
    var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    function date3(str) {
      const matches = DATE.exec(str);
      if (!matches)
        return false;
      const year = +matches[1];
      const month = +matches[2];
      const day = +matches[3];
      return month >= 1 && month <= 12 && day >= 1 && day <= (month === 2 && isLeapYear(year) ? 29 : DAYS[month]);
    }
    function compareDate(d1, d2) {
      if (!(d1 && d2))
        return void 0;
      if (d1 > d2)
        return 1;
      if (d1 < d2)
        return -1;
      return 0;
    }
    var TIME = /^(\d\d):(\d\d):(\d\d(?:\.\d+)?)(z|([+-])(\d\d)(?::?(\d\d))?)?$/i;
    function getTime(strictTimeZone) {
      return function time3(str) {
        const matches = TIME.exec(str);
        if (!matches)
          return false;
        const hr = +matches[1];
        const min = +matches[2];
        const sec = +matches[3];
        const tz = matches[4];
        const tzSign = matches[5] === "-" ? -1 : 1;
        const tzH = +(matches[6] || 0);
        const tzM = +(matches[7] || 0);
        if (tzH > 23 || tzM > 59 || strictTimeZone && !tz)
          return false;
        if (hr <= 23 && min <= 59 && sec < 60)
          return true;
        const utcMin = min - tzM * tzSign;
        const utcHr = hr - tzH * tzSign - (utcMin < 0 ? 1 : 0);
        return (utcHr === 23 || utcHr === -1) && (utcMin === 59 || utcMin === -1) && sec < 61;
      };
    }
    function compareTime(s1, s2) {
      if (!(s1 && s2))
        return void 0;
      const t1 = (/* @__PURE__ */ new Date("2020-01-01T" + s1)).valueOf();
      const t2 = (/* @__PURE__ */ new Date("2020-01-01T" + s2)).valueOf();
      if (!(t1 && t2))
        return void 0;
      return t1 - t2;
    }
    function compareIsoTime(t1, t2) {
      if (!(t1 && t2))
        return void 0;
      const a1 = TIME.exec(t1);
      const a2 = TIME.exec(t2);
      if (!(a1 && a2))
        return void 0;
      t1 = a1[1] + a1[2] + a1[3];
      t2 = a2[1] + a2[2] + a2[3];
      if (t1 > t2)
        return 1;
      if (t1 < t2)
        return -1;
      return 0;
    }
    var DATE_TIME_SEPARATOR = /t|\s/i;
    function getDateTime(strictTimeZone) {
      const time3 = getTime(strictTimeZone);
      return function date_time(str) {
        const dateTime = str.split(DATE_TIME_SEPARATOR);
        return dateTime.length === 2 && date3(dateTime[0]) && time3(dateTime[1]);
      };
    }
    function compareDateTime(dt1, dt2) {
      if (!(dt1 && dt2))
        return void 0;
      const d1 = new Date(dt1).valueOf();
      const d2 = new Date(dt2).valueOf();
      if (!(d1 && d2))
        return void 0;
      return d1 - d2;
    }
    function compareIsoDateTime(dt1, dt2) {
      if (!(dt1 && dt2))
        return void 0;
      const [d1, t1] = dt1.split(DATE_TIME_SEPARATOR);
      const [d2, t2] = dt2.split(DATE_TIME_SEPARATOR);
      const res = compareDate(d1, d2);
      if (res === void 0)
        return void 0;
      return res || compareTime(t1, t2);
    }
    var NOT_URI_FRAGMENT = /\/|:/;
    var URI = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    function uri(str) {
      return NOT_URI_FRAGMENT.test(str) && URI.test(str);
    }
    var BYTE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/gm;
    function byte(str) {
      BYTE.lastIndex = 0;
      return BYTE.test(str);
    }
    var MIN_INT32 = -(2 ** 31);
    var MAX_INT32 = 2 ** 31 - 1;
    function validateInt32(value) {
      return Number.isInteger(value) && value <= MAX_INT32 && value >= MIN_INT32;
    }
    function validateInt64(value) {
      return Number.isInteger(value);
    }
    function validateNumber() {
      return true;
    }
    var Z_ANCHOR = /[^\\]\\Z/;
    function regex(str) {
      if (Z_ANCHOR.test(str))
        return false;
      try {
        new RegExp(str);
        return true;
      } catch (e) {
        return false;
      }
    }
  }
});

// node_modules/ajv-formats/dist/limit.js
var require_limit = __commonJS({
  "node_modules/ajv-formats/dist/limit.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.formatLimitDefinition = void 0;
    var ajv_1 = require_ajv();
    var codegen_1 = require_codegen();
    var ops = codegen_1.operators;
    var KWDs = {
      formatMaximum: { okStr: "<=", ok: ops.LTE, fail: ops.GT },
      formatMinimum: { okStr: ">=", ok: ops.GTE, fail: ops.LT },
      formatExclusiveMaximum: { okStr: "<", ok: ops.LT, fail: ops.GTE },
      formatExclusiveMinimum: { okStr: ">", ok: ops.GT, fail: ops.LTE }
    };
    var error2 = {
      message: ({ keyword, schemaCode }) => (0, codegen_1.str)`should be ${KWDs[keyword].okStr} ${schemaCode}`,
      params: ({ keyword, schemaCode }) => (0, codegen_1._)`{comparison: ${KWDs[keyword].okStr}, limit: ${schemaCode}}`
    };
    exports.formatLimitDefinition = {
      keyword: Object.keys(KWDs),
      type: "string",
      schemaType: "string",
      $data: true,
      error: error2,
      code(cxt) {
        const { gen, data, schemaCode, keyword, it } = cxt;
        const { opts, self } = it;
        if (!opts.validateFormats)
          return;
        const fCxt = new ajv_1.KeywordCxt(it, self.RULES.all.format.definition, "format");
        if (fCxt.$data)
          validate$DataFormat();
        else
          validateFormat();
        function validate$DataFormat() {
          const fmts = gen.scopeValue("formats", {
            ref: self.formats,
            code: opts.code.formats
          });
          const fmt = gen.const("fmt", (0, codegen_1._)`${fmts}[${fCxt.schemaCode}]`);
          cxt.fail$data((0, codegen_1.or)((0, codegen_1._)`typeof ${fmt} != "object"`, (0, codegen_1._)`${fmt} instanceof RegExp`, (0, codegen_1._)`typeof ${fmt}.compare != "function"`, compareCode(fmt)));
        }
        function validateFormat() {
          const format = fCxt.schema;
          const fmtDef = self.formats[format];
          if (!fmtDef || fmtDef === true)
            return;
          if (typeof fmtDef != "object" || fmtDef instanceof RegExp || typeof fmtDef.compare != "function") {
            throw new Error(`"${keyword}": format "${format}" does not define "compare" function`);
          }
          const fmt = gen.scopeValue("formats", {
            key: format,
            ref: fmtDef,
            code: opts.code.formats ? (0, codegen_1._)`${opts.code.formats}${(0, codegen_1.getProperty)(format)}` : void 0
          });
          cxt.fail$data(compareCode(fmt));
        }
        function compareCode(fmt) {
          return (0, codegen_1._)`${fmt}.compare(${data}, ${schemaCode}) ${KWDs[keyword].fail} 0`;
        }
      },
      dependencies: ["format"]
    };
    var formatLimitPlugin = (ajv) => {
      ajv.addKeyword(exports.formatLimitDefinition);
      return ajv;
    };
    exports.default = formatLimitPlugin;
  }
});

// node_modules/ajv-formats/dist/index.js
var require_dist = __commonJS({
  "node_modules/ajv-formats/dist/index.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var formats_1 = require_formats();
    var limit_1 = require_limit();
    var codegen_1 = require_codegen();
    var fullName = new codegen_1.Name("fullFormats");
    var fastName = new codegen_1.Name("fastFormats");
    var formatsPlugin = (ajv, opts = { keywords: true }) => {
      if (Array.isArray(opts)) {
        addFormats(ajv, opts, formats_1.fullFormats, fullName);
        return ajv;
      }
      const [formats, exportName] = opts.mode === "fast" ? [formats_1.fastFormats, fastName] : [formats_1.fullFormats, fullName];
      const list = opts.formats || formats_1.formatNames;
      addFormats(ajv, list, formats, exportName);
      if (opts.keywords)
        (0, limit_1.default)(ajv);
      return ajv;
    };
    formatsPlugin.get = (name, mode = "full") => {
      const formats = mode === "fast" ? formats_1.fastFormats : formats_1.fullFormats;
      const f = formats[name];
      if (!f)
        throw new Error(`Unknown format "${name}"`);
      return f;
    };
    function addFormats(ajv, list, fs9, exportName) {
      var _a;
      var _b;
      (_a = (_b = ajv.opts.code).formats) !== null && _a !== void 0 ? _a : _b.formats = (0, codegen_1._)`require("ajv-formats/dist/formats").${exportName}`;
      for (const f of list)
        ajv.addFormat(f, fs9[f]);
    }
    module.exports = exports = formatsPlugin;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = formatsPlugin;
  }
});

// src/server/index.ts
import fs8 from "node:fs";
import path8 from "node:path";
import { fileURLToPath as fileURLToPath3 } from "node:url";

// node_modules/zod/v4/core/core.js
var NEVER = Object.freeze({
  status: "aborted"
});
// @__NO_SIDE_EFFECTS__
function $constructor(name, initializer3, params) {
  function init(inst, def) {
    var _a;
    Object.defineProperty(inst, "_zod", {
      value: inst._zod ?? {},
      enumerable: false
    });
    (_a = inst._zod).traits ?? (_a.traits = /* @__PURE__ */ new Set());
    inst._zod.traits.add(name);
    initializer3(inst, def);
    for (const k in _.prototype) {
      if (!(k in inst))
        Object.defineProperty(inst, k, { value: _.prototype[k].bind(inst) });
    }
    inst._zod.constr = _;
    inst._zod.def = def;
  }
  const Parent = params?.Parent ?? Object;
  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition() : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");
var $ZodAsyncError = class extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
};
var globalConfig = {};
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}

// node_modules/zod/v4/core/util.js
var util_exports = {};
__export(util_exports, {
  BIGINT_FORMAT_RANGES: () => BIGINT_FORMAT_RANGES,
  Class: () => Class,
  NUMBER_FORMAT_RANGES: () => NUMBER_FORMAT_RANGES,
  aborted: () => aborted,
  allowsEval: () => allowsEval,
  assert: () => assert,
  assertEqual: () => assertEqual,
  assertIs: () => assertIs,
  assertNever: () => assertNever,
  assertNotEqual: () => assertNotEqual,
  assignProp: () => assignProp,
  cached: () => cached,
  captureStackTrace: () => captureStackTrace,
  cleanEnum: () => cleanEnum,
  cleanRegex: () => cleanRegex,
  clone: () => clone,
  createTransparentProxy: () => createTransparentProxy,
  defineLazy: () => defineLazy,
  esc: () => esc,
  escapeRegex: () => escapeRegex,
  extend: () => extend,
  finalizeIssue: () => finalizeIssue,
  floatSafeRemainder: () => floatSafeRemainder,
  getElementAtPath: () => getElementAtPath,
  getEnumValues: () => getEnumValues,
  getLengthableOrigin: () => getLengthableOrigin,
  getParsedType: () => getParsedType,
  getSizableOrigin: () => getSizableOrigin,
  isObject: () => isObject,
  isPlainObject: () => isPlainObject,
  issue: () => issue,
  joinValues: () => joinValues,
  jsonStringifyReplacer: () => jsonStringifyReplacer,
  merge: () => merge,
  normalizeParams: () => normalizeParams,
  nullish: () => nullish,
  numKeys: () => numKeys,
  omit: () => omit,
  optionalKeys: () => optionalKeys,
  partial: () => partial,
  pick: () => pick,
  prefixIssues: () => prefixIssues,
  primitiveTypes: () => primitiveTypes,
  promiseAllObject: () => promiseAllObject,
  propertyKeyTypes: () => propertyKeyTypes,
  randomString: () => randomString,
  required: () => required,
  stringifyPrimitive: () => stringifyPrimitive,
  unwrapMessage: () => unwrapMessage
});
function assertEqual(val) {
  return val;
}
function assertNotEqual(val) {
  return val;
}
function assertIs(_arg) {
}
function assertNever(_x) {
  throw new Error();
}
function assert(_) {
}
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function joinValues(array2, separator = "|") {
  return array2.map((val) => stringifyPrimitive(val)).join(separator);
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === void 0;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
function defineLazy(object3, key, getter) {
  const set = false;
  Object.defineProperty(object3, key, {
    get() {
      if (!set) {
        const value = getter();
        object3[key] = value;
        return value;
      }
      throw new Error("cached value already set");
    },
    set(v) {
      Object.defineProperty(object3, key, {
        value: v
        // configurable: true,
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function getElementAtPath(obj, path9) {
  if (!path9)
    return obj;
  return path9.reduce((acc, key) => acc?.[key], obj);
}
function promiseAllObject(promisesObj) {
  const keys = Object.keys(promisesObj);
  const promises = keys.map((key) => promisesObj[key]);
  return Promise.all(promises).then((results) => {
    const resolvedObj = {};
    for (let i = 0; i < keys.length; i++) {
      resolvedObj[keys[i]] = results[i];
    }
    return resolvedObj;
  });
}
function randomString(length = 10) {
  const chars = "abcdefghijklmnopqrstuvwxyz";
  let str = "";
  for (let i = 0; i < length; i++) {
    str += chars[Math.floor(Math.random() * chars.length)];
  }
  return str;
}
function esc(str) {
  return JSON.stringify(str);
}
var captureStackTrace = Error.captureStackTrace ? Error.captureStackTrace : (..._args) => {
};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = cached(() => {
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === void 0)
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function numKeys(data) {
  let keyCount = 0;
  for (const key in data) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      keyCount++;
    }
  }
  return keyCount;
}
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return "undefined";
    case "string":
      return "string";
    case "number":
      return Number.isNaN(data) ? "nan" : "number";
    case "boolean":
      return "boolean";
    case "function":
      return "function";
    case "bigint":
      return "bigint";
    case "symbol":
      return "symbol";
    case "object":
      if (Array.isArray(data)) {
        return "array";
      }
      if (data === null) {
        return "null";
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return "promise";
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return "map";
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return "set";
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return "date";
      }
      if (typeof File !== "undefined" && data instanceof File) {
        return "file";
      }
      return "object";
    default:
      throw new Error(`Unknown data type: ${t}`);
  }
};
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
var primitiveTypes = /* @__PURE__ */ new Set(["string", "number", "bigint", "boolean", "symbol", "undefined"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== void 0) {
    if (params?.error !== void 0)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function createTransparentProxy(getter) {
  let target;
  return new Proxy({}, {
    get(_, prop, receiver) {
      target ?? (target = getter());
      return Reflect.get(target, prop, receiver);
    },
    set(_, prop, value, receiver) {
      target ?? (target = getter());
      return Reflect.set(target, prop, value, receiver);
    },
    has(_, prop) {
      target ?? (target = getter());
      return Reflect.has(target, prop);
    },
    deleteProperty(_, prop) {
      target ?? (target = getter());
      return Reflect.deleteProperty(target, prop);
    },
    ownKeys(_) {
      target ?? (target = getter());
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(_, prop) {
      target ?? (target = getter());
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },
    defineProperty(_, prop, descriptor) {
      target ?? (target = getter());
      return Reflect.defineProperty(target, prop, descriptor);
    }
  });
}
function stringifyPrimitive(value) {
  if (typeof value === "bigint")
    return value.toString() + "n";
  if (typeof value === "string")
    return `"${value}"`;
  return `${value}`;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
var BIGINT_FORMAT_RANGES = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function pick(schema, mask) {
  const newShape = {};
  const currDef = schema._zod.def;
  for (const key in mask) {
    if (!(key in currDef.shape)) {
      throw new Error(`Unrecognized key: "${key}"`);
    }
    if (!mask[key])
      continue;
    newShape[key] = currDef.shape[key];
  }
  return clone(schema, {
    ...schema._zod.def,
    shape: newShape,
    checks: []
  });
}
function omit(schema, mask) {
  const newShape = { ...schema._zod.def.shape };
  const currDef = schema._zod.def;
  for (const key in mask) {
    if (!(key in currDef.shape)) {
      throw new Error(`Unrecognized key: "${key}"`);
    }
    if (!mask[key])
      continue;
    delete newShape[key];
  }
  return clone(schema, {
    ...schema._zod.def,
    shape: newShape,
    checks: []
  });
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const def = {
    ...schema._zod.def,
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    checks: []
    // delete existing checks
  };
  return clone(schema, def);
}
function merge(a, b) {
  return clone(a, {
    ...a._zod.def,
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    catchall: b._zod.def.catchall,
    checks: []
    // delete existing checks
  });
}
function partial(Class2, schema, mask) {
  const oldShape = schema._zod.def.shape;
  const shape = { ...oldShape };
  if (mask) {
    for (const key in mask) {
      if (!(key in oldShape)) {
        throw new Error(`Unrecognized key: "${key}"`);
      }
      if (!mask[key])
        continue;
      shape[key] = Class2 ? new Class2({
        type: "optional",
        innerType: oldShape[key]
      }) : oldShape[key];
    }
  } else {
    for (const key in oldShape) {
      shape[key] = Class2 ? new Class2({
        type: "optional",
        innerType: oldShape[key]
      }) : oldShape[key];
    }
  }
  return clone(schema, {
    ...schema._zod.def,
    shape,
    checks: []
  });
}
function required(Class2, schema, mask) {
  const oldShape = schema._zod.def.shape;
  const shape = { ...oldShape };
  if (mask) {
    for (const key in mask) {
      if (!(key in shape)) {
        throw new Error(`Unrecognized key: "${key}"`);
      }
      if (!mask[key])
        continue;
      shape[key] = new Class2({
        type: "nonoptional",
        innerType: oldShape[key]
      });
    }
  } else {
    for (const key in oldShape) {
      shape[key] = new Class2({
        type: "nonoptional",
        innerType: oldShape[key]
      });
    }
  }
  return clone(schema, {
    ...schema._zod.def,
    shape,
    // optional: [],
    checks: []
  });
}
function aborted(x, startIndex = 0) {
  for (let i = startIndex; i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true)
      return true;
  }
  return false;
}
function prefixIssues(path9, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path9);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config2) {
  const full = { ...iss, path: iss.path ?? [] };
  if (!iss.message) {
    const message = unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config2.customError?.(iss)) ?? unwrapMessage(config2.localeError?.(iss)) ?? "Invalid input";
    full.message = message;
  }
  delete full.inst;
  delete full.continue;
  if (!ctx?.reportInput) {
    delete full.input;
  }
  return full;
}
function getSizableOrigin(input) {
  if (input instanceof Set)
    return "set";
  if (input instanceof Map)
    return "map";
  if (input instanceof File)
    return "file";
  return "unknown";
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}
function cleanEnum(obj) {
  return Object.entries(obj).filter(([k, _]) => {
    return Number.isNaN(Number.parseInt(k, 10));
  }).map((el) => el[1]);
}
var Class = class {
  constructor(..._args) {
  }
};

// node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  Object.defineProperty(inst, "message", {
    get() {
      return JSON.stringify(def, jsonStringifyReplacer, 2);
    },
    enumerable: true
    // configurable: false,
  });
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error2, mapper = (issue2) => issue2.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error2.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error2, _mapper) {
  const mapper = _mapper || function(issue2) {
    return issue2.message;
  };
  const fieldErrors = { _errors: [] };
  const processError = (error3) => {
    for (const issue2 of error3.issues) {
      if (issue2.code === "invalid_union" && issue2.errors.length) {
        issue2.errors.map((issues) => processError({ issues }));
      } else if (issue2.code === "invalid_key") {
        processError({ issues: issue2.issues });
      } else if (issue2.code === "invalid_element") {
        processError({ issues: issue2.issues });
      } else if (issue2.path.length === 0) {
        fieldErrors._errors.push(mapper(issue2));
      } else {
        let curr = fieldErrors;
        let i = 0;
        while (i < issue2.path.length) {
          const el = issue2.path[i];
          const terminal = i === issue2.path.length - 1;
          if (!terminal) {
            curr[el] = curr[el] || { _errors: [] };
          } else {
            curr[el] = curr[el] || { _errors: [] };
            curr[el]._errors.push(mapper(issue2));
          }
          curr = curr[el];
          i++;
        }
      }
    }
  };
  processError(error2);
  return fieldErrors;
}

// node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? Object.assign(_ctx, { async: false }) : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError();
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? Object.assign(_ctx, { async: true }) : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError();
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? Object.assign(_ctx, { async: true }) : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);

// node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][^\s-]{8,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version2) => {
  if (!version2)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version2}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var hostname = /^([a-zA-Z0-9-]+\.)*[a-zA-Z0-9-]+$/;
var e164 = /^\+(?:[0-9]){6,14}[0-9]$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time3 = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-]\\d{2}:\\d{2})`);
  const timeRegex = `${time3}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer = /^\d+$/;
var number = /^-?\d+(?:\.\d+)?/i;
var boolean = /true|false/i;
var _null = /null/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    var _a;
    (_a = inst2._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inst
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const curr = inst2._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst2._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const curr = inst2._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst2._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {
    });
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// node_modules/zod/v4/core/doc.js
var Doc = class {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split("\n").filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join("\n"));
  }
};

// node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 0,
  patch: 0
};

// node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks2, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks2) {
        if (ch._zod.def.when) {
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError();
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    inst._zod.run = (payload, ctx) => {
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError();
        return result.then((result2) => runChecks(result2, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  inst["~standard"] = {
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  };
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_2) {
      }
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === void 0)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const orig = payload.value;
      const url = new URL(orig);
      const href = url.href;
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (!orig.endsWith("/") && href.endsWith("/")) {
        payload.value = href.slice(0, -1);
      } else {
        payload.value = href;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = `ipv4`;
  });
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = `ipv6`;
  });
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const [address, prefix] = payload.value.split("/");
    try {
      if (!prefix)
        throw new Error();
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error();
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error();
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    inst2._zod.bag.contentEncoding = "base64";
  });
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base642 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base642.padEnd(Math.ceil(base642.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    inst2._zod.bag.contentEncoding = "base64url";
  });
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {
      }
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : void 0 : void 0;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {
      }
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = /* @__PURE__ */ new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0; i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result2) => handleArrayResult(result2, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handleObjectResult(result, final, key) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(key, result.issues));
  }
  final.value[key] = result.value;
}
function handleOptionalObjectResult(result, final, key, input) {
  if (result.issues.length) {
    if (input[key] === void 0) {
      if (key in input) {
        final.value[key] = void 0;
      } else {
        final.value[key] = result.value;
      }
    } else {
      final.issues.push(...prefixIssues(key, result.issues));
    }
  } else if (result.value === void 0) {
    if (key in input)
      final.value[key] = void 0;
  } else {
    final.value[key] = result.value;
  }
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const _normalized = cached(() => {
    const keys = Object.keys(def.shape);
    for (const k of keys) {
      if (!(def.shape[k] instanceof $ZodType)) {
        throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
      }
    }
    const okeys = optionalKeys(def.shape);
    return {
      shape: def.shape,
      keys,
      keySet: new Set(keys),
      numKeys: keys.length,
      optionalKeys: new Set(okeys)
    };
  });
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = /* @__PURE__ */ new Set());
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = /* @__PURE__ */ Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {}`);
    for (const key of normalized.keys) {
      if (normalized.optionalKeys.has(key)) {
        const id = ids[key];
        doc.write(`const ${id} = ${parseStr(key)};`);
        const k = esc(key);
        doc.write(`
        if (${id}.issues.length) {
          if (input[${k}] === undefined) {
            if (${k} in input) {
              newResult[${k}] = undefined;
            }
          } else {
            payload.issues = payload.issues.concat(
              ${id}.issues.map((iss) => ({
                ...iss,
                path: iss.path ? [${k}, ...iss.path] : [${k}],
              }))
            );
          }
        } else if (${id}.value === undefined) {
          if (${k} in input) newResult[${k}] = undefined;
        } else {
          newResult[${k}] = ${id}.value;
        }
        `);
      } else {
        const id = ids[key];
        doc.write(`const ${id} = ${parseStr(key)};`);
        doc.write(`
          if (${id}.issues.length) payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${esc(key)}, ...iss.path] : [${esc(key)}]
          })));`);
        doc.write(`newResult[${esc(key)}] = ${id}.value`);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
    } else {
      payload.value = {};
      const shape = value.shape;
      for (const key of value.keys) {
        const el = shape[key];
        const r = el._zod.run({ value: input[key], issues: [] }, ctx);
        const isOptional = el._zod.optin === "optional" && el._zod.optout === "optional";
        if (r instanceof Promise) {
          proms.push(r.then((r2) => isOptional ? handleOptionalObjectResult(r2, payload, key, input) : handleObjectResult(r2, payload, key)));
        } else if (isOptional) {
          handleOptionalObjectResult(r, payload, key, input);
        } else {
          handleObjectResult(r, payload, key);
        }
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    const unrecognized = [];
    const keySet = value.keySet;
    const _catchall = catchall._zod;
    const t = _catchall.def.type;
    for (const key of Object.keys(input)) {
      if (keySet.has(key))
        continue;
      if (t === "never") {
        unrecognized.push(key);
        continue;
      }
      const r = _catchall.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r2) => handleObjectResult(r2, payload, key)));
      } else {
        handleObjectResult(r, payload, key);
      }
    }
    if (unrecognized.length) {
      payload.issues.push({
        code: "unrecognized_keys",
        keys: unrecognized,
        input,
        inst
      });
    }
    if (!proms.length)
      return payload;
    return Promise.all(proms).then(() => {
      return payload;
    });
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : void 0);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return void 0;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results2) => {
      return handleUnionResults(results2, payload, inst, ctx);
    });
  };
});
var $ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  const _super = inst._zod.parse;
  defineLazy(inst._zod, "propValues", () => {
    const propValues = {};
    for (const option of def.options) {
      const pv = option._zod.propValues;
      if (!pv || Object.keys(pv).length === 0)
        throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
      for (const [k, v] of Object.entries(pv)) {
        if (!propValues[k])
          propValues[k] = /* @__PURE__ */ new Set();
        for (const val of v) {
          propValues[k].add(val);
        }
      }
    }
    return propValues;
  });
  const disc = cached(() => {
    const opts = def.options;
    const map = /* @__PURE__ */ new Map();
    for (const o of opts) {
      const values = o._zod.propValues[def.discriminator];
      if (!values || values.size === 0)
        throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(o)}"`);
      for (const v of values) {
        if (map.has(v)) {
          throw new Error(`Duplicate discriminator value "${String(v)}"`);
        }
        map.set(v, o);
      }
    }
    return map;
  });
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isObject(input)) {
      payload.issues.push({
        code: "invalid_type",
        expected: "object",
        input,
        inst
      });
      return payload;
    }
    const opt = disc.value.get(input?.[def.discriminator]);
    if (opt) {
      return opt._zod.run(payload, ctx);
    }
    if (def.unionFallback) {
      return _super(payload, ctx);
    }
    payload.issues.push({
      code: "invalid_union",
      errors: [],
      note: "No matching discriminator",
      input,
      path: [def.discriminator],
      inst
    });
    return payload;
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left2, right2]) => {
        return handleIntersectionResults(payload, left2, right2);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  if (left.issues.length) {
    result.issues.push(...left.issues);
  }
  if (right.issues.length) {
    result.issues.push(...right.issues);
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    if (def.keyType._zod.values) {
      const values = def.keyType._zod.values;
      payload.value = {};
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result2) => {
              if (result2.issues.length) {
                payload.issues.push(...prefixIssues(key, result2.issues));
              }
              payload.value[key] = result2.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[key] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!values.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        if (keyResult.issues.length) {
          payload.issues.push({
            origin: "record",
            code: "invalid_key",
            issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
            input: key,
            path: [key],
            inst
          });
          payload.value[keyResult.value] = keyResult.value;
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result2) => {
            if (result2.issues.length) {
              payload.issues.push(...prefixIssues(key, result2.issues));
            }
            payload.value[keyResult.value] = result2.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  inst._zod.values = new Set(values);
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (inst._zod.values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.values = new Set(def.values);
  inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? o.toString() : String(o)).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (inst._zod.values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    const _out = def.transform(payload.value, payload);
    if (_ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output2) => {
        payload.value = output2;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError();
    }
    payload.value = _out;
    return payload;
  };
});
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, void 0]) : void 0;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === void 0) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, null]) : void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => handleDefaultResult(result2, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === void 0) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => handleNonOptionalResult(result2, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === void 0) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => {
        payload.value = result2.value;
        if (result2.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result2.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  inst._zod.parse = (payload, ctx) => {
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left2) => handlePipeResult(left2, def, ctx));
    }
    return handlePipeResult(left, def, ctx);
  };
});
function handlePipeResult(left, def, ctx) {
  if (aborted(left)) {
    return left;
  }
  return def.out._zod.run({ value: left.value, issues: left.issues }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r2) => handleRefineResult(r2, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      // incorporates params.error into issue reporting
      path: [...inst._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !inst._zod.def.abort
      // params: inst._zod.def.params,
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}

// node_modules/zod/v4/locales/en.js
var parsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "number": {
      return Number.isNaN(data) ? "NaN" : "number";
    }
    case "object": {
      if (Array.isArray(data)) {
        return "array";
      }
      if (data === null) {
        return "null";
      }
      if (Object.getPrototypeOf(data) !== Object.prototype && data.constructor) {
        return data.constructor.name;
      }
    }
  }
  return t;
};
var error = () => {
  const Sizable = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const Nouns = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    jwt: "JWT",
    template_literal: "input"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type":
        return `Invalid input: expected ${issue2.expected}, received ${parsedType(issue2.input)}`;
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
        return `Invalid option: expected one of ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Too big: expected ${issue2.origin ?? "value"} to have ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
        return `Too big: expected ${issue2.origin ?? "value"} to be ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Too small: expected ${issue2.origin} to have ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Too small: expected ${issue2.origin} to be ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Invalid string: must start with "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Invalid string: must end with "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Invalid string: must include "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Invalid string: must match pattern ${_issue.pattern}`;
        return `Invalid ${Nouns[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${issue2.origin}`;
      case "invalid_union":
        return "Invalid input";
      case "invalid_element":
        return `Invalid value in ${issue2.origin}`;
      default:
        return `Invalid input`;
    }
  };
};
function en_default() {
  return {
    localeError: error()
  };
}

// node_modules/zod/v4/core/registries.js
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");
var $ZodRegistry = class {
  constructor() {
    this._map = /* @__PURE__ */ new Map();
    this._idmap = /* @__PURE__ */ new Map();
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      if (this._idmap.has(meta.id)) {
        throw new Error(`ID ${meta.id} already exists in the registry`);
      }
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = /* @__PURE__ */ new Map();
    this._idmap = /* @__PURE__ */ new Map();
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      return { ...pm, ...this._map.get(schema) };
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
};
function registry() {
  return new $ZodRegistry();
}
var globalRegistry = /* @__PURE__ */ registry();

// node_modules/zod/v4/core/api.js
function _string(Class2, params) {
  return new Class2({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class2, params) {
  return new Class2({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class2, params) {
  return new Class2({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class2, params) {
  return new Class2({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class2, params) {
  return new Class2({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class2, params) {
  return new Class2({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class2, params) {
  return new Class2({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class2, params) {
  return new Class2({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class2, params) {
  return new Class2({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class2, params) {
  return new Class2({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class2, params) {
  return new Class2({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class2, params) {
  return new Class2({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class2, params) {
  return new Class2({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class2, params) {
  return new Class2({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class2, params) {
  return new Class2({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class2, params) {
  return new Class2({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class2, params) {
  return new Class2({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class2, params) {
  return new Class2({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class2, params) {
  return new Class2({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class2, params) {
  return new Class2({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class2, params) {
  return new Class2({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class2, params) {
  return new Class2({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class2, params) {
  return new Class2({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class2, params) {
  return new Class2({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class2, params) {
  return new Class2({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class2, params) {
  return new Class2({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _null2(Class2, params) {
  return new Class2({
    type: "null",
    ...normalizeParams(params)
  });
}
function _unknown(Class2) {
  return new Class2({
    type: "unknown"
  });
}
function _never(Class2, params) {
  return new Class2({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _array(Class2, element, params) {
  return new Class2({
    type: "array",
    element,
    // get element() {
    //   return element;
    // },
    ...normalizeParams(params)
  });
}
function _custom(Class2, fn, _params) {
  const norm = normalizeParams(_params);
  norm.abort ?? (norm.abort = true);
  const schema = new Class2({
    type: "custom",
    check: "custom",
    fn,
    ...norm
  });
  return schema;
}
function _refine(Class2, fn, _params) {
  const schema = new Class2({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/zod-compat.js
function isZ4Schema(s) {
  const schema = s;
  return !!schema._zod;
}
function safeParse2(schema, data) {
  if (isZ4Schema(schema)) {
    const result2 = safeParse(schema, data);
    return result2;
  }
  const v3Schema = schema;
  const result = v3Schema.safeParse(data);
  return result;
}
function getObjectShape(schema) {
  if (!schema)
    return void 0;
  let rawShape;
  if (isZ4Schema(schema)) {
    const v4Schema = schema;
    rawShape = v4Schema._zod?.def?.shape;
  } else {
    const v3Schema = schema;
    rawShape = v3Schema.shape;
  }
  if (!rawShape)
    return void 0;
  if (typeof rawShape === "function") {
    try {
      return rawShape();
    } catch {
      return void 0;
    }
  }
  return rawShape;
}
function getLiteralValue(schema) {
  if (isZ4Schema(schema)) {
    const v4Schema = schema;
    const def2 = v4Schema._zod?.def;
    if (def2) {
      if (def2.value !== void 0)
        return def2.value;
      if (Array.isArray(def2.values) && def2.values.length > 0) {
        return def2.values[0];
      }
    }
  }
  const v3Schema = schema;
  const def = v3Schema._def;
  if (def) {
    if (def.value !== void 0)
      return def.value;
    if (Array.isArray(def.values) && def.values.length > 0) {
      return def.values[0];
    }
  }
  const directValue = schema.value;
  if (directValue !== void 0)
    return directValue;
  return void 0;
}

// node_modules/zod/v4/classic/iso.js
var iso_exports = {};
__export(iso_exports, {
  ZodISODate: () => ZodISODate,
  ZodISODateTime: () => ZodISODateTime,
  ZodISODuration: () => ZodISODuration,
  ZodISOTime: () => ZodISOTime,
  date: () => date2,
  datetime: () => datetime2,
  duration: () => duration2,
  time: () => time2
});
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
      // enumerable: false,
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
      // enumerable: false,
    },
    addIssue: {
      value: (issue2) => inst.issues.push(issue2)
      // enumerable: false,
    },
    addIssues: {
      value: (issues2) => inst.issues.push(...issues2)
      // enumerable: false,
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
      // enumerable: false,
    }
  });
};
var ZodError = $constructor("ZodError", initializer2);
var ZodRealError = $constructor("ZodError", initializer2, {
  Parent: Error
});

// node_modules/zod/v4/classic/parse.js
var parse2 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse3 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);

// node_modules/zod/v4/classic/schemas.js
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  inst.def = def;
  Object.defineProperty(inst, "_def", { value: def });
  inst.check = (...checks) => {
    return inst.clone(
      {
        ...def,
        checks: [
          ...def.checks ?? [],
          ...checks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }
      // { parent: true }
    );
  };
  inst.clone = (def2, params) => clone(inst, def2, params);
  inst.brand = () => inst;
  inst.register = ((reg, meta) => {
    reg.add(inst, meta);
    return inst;
  });
  inst.parse = (data, params) => parse2(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse3(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.refine = (check2, params) => inst.check(refine(check2, params));
  inst.superRefine = (refinement) => inst.check(superRefine(refinement));
  inst.overwrite = (fn) => inst.check(_overwrite(fn));
  inst.optional = () => optional(inst);
  inst.nullable = () => nullable(inst);
  inst.nullish = () => optional(nullable(inst));
  inst.nonoptional = (params) => nonoptional(inst, params);
  inst.array = () => array(inst);
  inst.or = (arg) => union([inst, arg]);
  inst.and = (arg) => intersection(inst, arg);
  inst.transform = (tx) => pipe(inst, transform(tx));
  inst.default = (def2) => _default(inst, def2);
  inst.prefault = (def2) => prefault(inst, def2);
  inst.catch = (params) => _catch(inst, params);
  inst.pipe = (target) => pipe(inst, target);
  inst.readonly = () => readonly(inst);
  inst.describe = (description) => {
    const cl = inst.clone();
    globalRegistry.add(cl, { description });
    return cl;
  };
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  inst.meta = (...args) => {
    if (args.length === 0) {
      return globalRegistry.get(inst);
    }
    const cl = inst.clone();
    globalRegistry.add(cl, args[0]);
    return cl;
  };
  inst.isOptional = () => inst.safeParse(void 0).success;
  inst.isNullable = () => inst.safeParse(null).success;
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  inst.regex = (...args) => inst.check(_regex(...args));
  inst.includes = (...args) => inst.check(_includes(...args));
  inst.startsWith = (...args) => inst.check(_startsWith(...args));
  inst.endsWith = (...args) => inst.check(_endsWith(...args));
  inst.min = (...args) => inst.check(_minLength(...args));
  inst.max = (...args) => inst.check(_maxLength(...args));
  inst.length = (...args) => inst.check(_length(...args));
  inst.nonempty = (...args) => inst.check(_minLength(1, ...args));
  inst.lowercase = (params) => inst.check(_lowercase(params));
  inst.uppercase = (params) => inst.check(_uppercase(params));
  inst.trim = () => inst.check(_trim());
  inst.normalize = (...args) => inst.check(_normalize(...args));
  inst.toLowerCase = () => inst.check(_toLowerCase());
  inst.toUpperCase = () => inst.check(_toUpperCase());
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst.gt = (value, params) => inst.check(_gt(value, params));
  inst.gte = (value, params) => inst.check(_gte(value, params));
  inst.min = (value, params) => inst.check(_gte(value, params));
  inst.lt = (value, params) => inst.check(_lt(value, params));
  inst.lte = (value, params) => inst.check(_lte(value, params));
  inst.max = (value, params) => inst.check(_lte(value, params));
  inst.int = (params) => inst.check(int(params));
  inst.safe = (params) => inst.check(int(params));
  inst.positive = (params) => inst.check(_gt(0, params));
  inst.nonnegative = (params) => inst.check(_gte(0, params));
  inst.negative = (params) => inst.check(_lt(0, params));
  inst.nonpositive = (params) => inst.check(_lte(0, params));
  inst.multipleOf = (value, params) => inst.check(_multipleOf(value, params));
  inst.step = (value, params) => inst.check(_multipleOf(value, params));
  inst.finite = () => inst;
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst.element = def.element;
  inst.min = (minLength, params) => inst.check(_minLength(minLength, params));
  inst.nonempty = (params) => inst.check(_minLength(1, params));
  inst.max = (maxLength, params) => inst.check(_maxLength(maxLength, params));
  inst.length = (len, params) => inst.check(_length(len, params));
  inst.unwrap = () => inst.element;
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObject.init(inst, def);
  ZodType.init(inst, def);
  util_exports.defineLazy(inst, "shape", () => def.shape);
  inst.keyof = () => _enum(Object.keys(inst._zod.def.shape));
  inst.catchall = (catchall) => inst.clone({ ...inst._zod.def, catchall });
  inst.passthrough = () => inst.clone({ ...inst._zod.def, catchall: unknown() });
  inst.loose = () => inst.clone({ ...inst._zod.def, catchall: unknown() });
  inst.strict = () => inst.clone({ ...inst._zod.def, catchall: never() });
  inst.strip = () => inst.clone({ ...inst._zod.def, catchall: void 0 });
  inst.extend = (incoming) => {
    return util_exports.extend(inst, incoming);
  };
  inst.merge = (other) => util_exports.merge(inst, other);
  inst.pick = (mask) => util_exports.pick(inst, mask);
  inst.omit = (mask) => util_exports.omit(inst, mask);
  inst.partial = (...args) => util_exports.partial(ZodOptional, inst, args[0]);
  inst.required = (...args) => util_exports.required(ZodNonOptional, inst, args[0]);
});
function object2(shape, params) {
  const def = {
    type: "object",
    get shape() {
      util_exports.assignProp(this, "shape", { ...shape });
      return this.shape;
    },
    ...util_exports.normalizeParams(params)
  };
  return new ZodObject(def);
}
function looseObject(shape, params) {
  return new ZodObject({
    type: "object",
    get shape() {
      util_exports.assignProp(this, "shape", { ...shape });
      return this.shape;
    },
    catchall: unknown(),
    ...util_exports.normalizeParams(params)
  });
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...util_exports.normalizeParams(params)
  });
}
var ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodDiscriminatedUnion", (inst, def) => {
  ZodUnion.init(inst, def);
  $ZodDiscriminatedUnion.init(inst, def);
});
function discriminatedUnion(discriminator, options, params) {
  return new ZodDiscriminatedUnion({
    type: "union",
    options,
    discriminator,
    ...util_exports.normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...util_exports.normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...util_exports.normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...util_exports.normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...util_exports.normalizeParams(params)
  });
}
var ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst.values = new Set(def.values);
  Object.defineProperty(inst, "value", {
    get() {
      if (def.values.length > 1) {
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      }
      return def.values[0];
    }
  });
});
function literal(value, params) {
  return new ZodLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...util_exports.normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(util_exports.issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        _issue.continue ?? (_issue.continue = true);
        payload.issues.push(util_exports.issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output2) => {
        payload.value = output2;
        return payload;
      });
    }
    payload.value = output;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : defaultValue;
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : defaultValue;
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...util_exports.normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
    // ...util.normalizeParams(params),
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
});
function check(fn) {
  const ch = new $ZodCheck({
    check: "custom"
    // ...util.normalizeParams(params),
  });
  ch._zod.check = fn;
  return ch;
}
function custom(fn, _params) {
  return _custom(ZodCustom, fn ?? (() => true), _params);
}
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn) {
  const ch = check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(util_exports.issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(util_exports.issue(_issue));
      }
    };
    return fn(payload.value, payload);
  });
  return ch;
}
function preprocess(fn, schema) {
  return pipe(transform(fn), schema);
}

// node_modules/zod/v4/classic/external.js
config(en_default());

// node_modules/@modelcontextprotocol/sdk/dist/esm/types.js
var LATEST_PROTOCOL_VERSION = "2025-11-25";
var SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION, "2025-06-18", "2025-03-26", "2024-11-05", "2024-10-07"];
var RELATED_TASK_META_KEY = "io.modelcontextprotocol/related-task";
var JSONRPC_VERSION = "2.0";
var AssertObjectSchema = custom((v) => v !== null && (typeof v === "object" || typeof v === "function"));
var ProgressTokenSchema = union([string2(), number2().int()]);
var CursorSchema = string2();
var TaskCreationParamsSchema = looseObject({
  /**
   * Requested duration in milliseconds to retain task from creation.
   */
  ttl: number2().optional(),
  /**
   * Time in milliseconds to wait between task status requests.
   */
  pollInterval: number2().optional()
});
var TaskMetadataSchema = object2({
  ttl: number2().optional()
});
var RelatedTaskMetadataSchema = object2({
  taskId: string2()
});
var RequestMetaSchema = looseObject({
  /**
   * If specified, the caller is requesting out-of-band progress notifications for this request (as represented by notifications/progress). The value of this parameter is an opaque token that will be attached to any subsequent notifications. The receiver is not obligated to provide these notifications.
   */
  progressToken: ProgressTokenSchema.optional(),
  /**
   * If specified, this request is related to the provided task.
   */
  [RELATED_TASK_META_KEY]: RelatedTaskMetadataSchema.optional()
});
var BaseRequestParamsSchema = object2({
  /**
   * See [General fields: `_meta`](/specification/draft/basic/index#meta) for notes on `_meta` usage.
   */
  _meta: RequestMetaSchema.optional()
});
var TaskAugmentedRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * If specified, the caller is requesting task-augmented execution for this request.
   * The request will return a CreateTaskResult immediately, and the actual result can be
   * retrieved later via tasks/result.
   *
   * Task augmentation is subject to capability negotiation - receivers MUST declare support
   * for task augmentation of specific request types in their capabilities.
   */
  task: TaskMetadataSchema.optional()
});
var isTaskAugmentedRequestParams = (value) => TaskAugmentedRequestParamsSchema.safeParse(value).success;
var RequestSchema = object2({
  method: string2(),
  params: BaseRequestParamsSchema.loose().optional()
});
var NotificationsParamsSchema = object2({
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: RequestMetaSchema.optional()
});
var NotificationSchema = object2({
  method: string2(),
  params: NotificationsParamsSchema.loose().optional()
});
var ResultSchema = looseObject({
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: RequestMetaSchema.optional()
});
var RequestIdSchema = union([string2(), number2().int()]);
var JSONRPCRequestSchema = object2({
  jsonrpc: literal(JSONRPC_VERSION),
  id: RequestIdSchema,
  ...RequestSchema.shape
}).strict();
var isJSONRPCRequest = (value) => JSONRPCRequestSchema.safeParse(value).success;
var JSONRPCNotificationSchema = object2({
  jsonrpc: literal(JSONRPC_VERSION),
  ...NotificationSchema.shape
}).strict();
var isJSONRPCNotification = (value) => JSONRPCNotificationSchema.safeParse(value).success;
var JSONRPCResultResponseSchema = object2({
  jsonrpc: literal(JSONRPC_VERSION),
  id: RequestIdSchema,
  result: ResultSchema
}).strict();
var isJSONRPCResultResponse = (value) => JSONRPCResultResponseSchema.safeParse(value).success;
var ErrorCode;
(function(ErrorCode2) {
  ErrorCode2[ErrorCode2["ConnectionClosed"] = -32e3] = "ConnectionClosed";
  ErrorCode2[ErrorCode2["RequestTimeout"] = -32001] = "RequestTimeout";
  ErrorCode2[ErrorCode2["ParseError"] = -32700] = "ParseError";
  ErrorCode2[ErrorCode2["InvalidRequest"] = -32600] = "InvalidRequest";
  ErrorCode2[ErrorCode2["MethodNotFound"] = -32601] = "MethodNotFound";
  ErrorCode2[ErrorCode2["InvalidParams"] = -32602] = "InvalidParams";
  ErrorCode2[ErrorCode2["InternalError"] = -32603] = "InternalError";
  ErrorCode2[ErrorCode2["UrlElicitationRequired"] = -32042] = "UrlElicitationRequired";
})(ErrorCode || (ErrorCode = {}));
var JSONRPCErrorResponseSchema = object2({
  jsonrpc: literal(JSONRPC_VERSION),
  id: RequestIdSchema.optional(),
  error: object2({
    /**
     * The error type that occurred.
     */
    code: number2().int(),
    /**
     * A short description of the error. The message SHOULD be limited to a concise single sentence.
     */
    message: string2(),
    /**
     * Additional information about the error. The value of this member is defined by the sender (e.g. detailed error information, nested errors etc.).
     */
    data: unknown().optional()
  })
}).strict();
var isJSONRPCErrorResponse = (value) => JSONRPCErrorResponseSchema.safeParse(value).success;
var JSONRPCMessageSchema = union([
  JSONRPCRequestSchema,
  JSONRPCNotificationSchema,
  JSONRPCResultResponseSchema,
  JSONRPCErrorResponseSchema
]);
var JSONRPCResponseSchema = union([JSONRPCResultResponseSchema, JSONRPCErrorResponseSchema]);
var EmptyResultSchema = ResultSchema.strict();
var CancelledNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The ID of the request to cancel.
   *
   * This MUST correspond to the ID of a request previously issued in the same direction.
   */
  requestId: RequestIdSchema.optional(),
  /**
   * An optional string describing the reason for the cancellation. This MAY be logged or presented to the user.
   */
  reason: string2().optional()
});
var CancelledNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/cancelled"),
  params: CancelledNotificationParamsSchema
});
var IconSchema = object2({
  /**
   * URL or data URI for the icon.
   */
  src: string2(),
  /**
   * Optional MIME type for the icon.
   */
  mimeType: string2().optional(),
  /**
   * Optional array of strings that specify sizes at which the icon can be used.
   * Each string should be in WxH format (e.g., `"48x48"`, `"96x96"`) or `"any"` for scalable formats like SVG.
   *
   * If not provided, the client should assume that the icon can be used at any size.
   */
  sizes: array(string2()).optional(),
  /**
   * Optional specifier for the theme this icon is designed for. `light` indicates
   * the icon is designed to be used with a light background, and `dark` indicates
   * the icon is designed to be used with a dark background.
   *
   * If not provided, the client should assume the icon can be used with any theme.
   */
  theme: _enum(["light", "dark"]).optional()
});
var IconsSchema = object2({
  /**
   * Optional set of sized icons that the client can display in a user interface.
   *
   * Clients that support rendering icons MUST support at least the following MIME types:
   * - `image/png` - PNG images (safe, universal compatibility)
   * - `image/jpeg` (and `image/jpg`) - JPEG images (safe, universal compatibility)
   *
   * Clients that support rendering icons SHOULD also support:
   * - `image/svg+xml` - SVG images (scalable but requires security precautions)
   * - `image/webp` - WebP images (modern, efficient format)
   */
  icons: array(IconSchema).optional()
});
var BaseMetadataSchema = object2({
  /** Intended for programmatic or logical use, but used as a display name in past specs or fallback */
  name: string2(),
  /**
   * Intended for UI and end-user contexts — optimized to be human-readable and easily understood,
   * even by those unfamiliar with domain-specific terminology.
   *
   * If not provided, the name should be used for display (except for Tool,
   * where `annotations.title` should be given precedence over using `name`,
   * if present).
   */
  title: string2().optional()
});
var ImplementationSchema = BaseMetadataSchema.extend({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  version: string2(),
  /**
   * An optional URL of the website for this implementation.
   */
  websiteUrl: string2().optional(),
  /**
   * An optional human-readable description of what this implementation does.
   *
   * This can be used by clients or servers to provide context about their purpose
   * and capabilities. For example, a server might describe the types of resources
   * or tools it provides, while a client might describe its intended use case.
   */
  description: string2().optional()
});
var FormElicitationCapabilitySchema = intersection(object2({
  applyDefaults: boolean2().optional()
}), record(string2(), unknown()));
var ElicitationCapabilitySchema = preprocess((value) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if (Object.keys(value).length === 0) {
      return { form: {} };
    }
  }
  return value;
}, intersection(object2({
  form: FormElicitationCapabilitySchema.optional(),
  url: AssertObjectSchema.optional()
}), record(string2(), unknown()).optional()));
var ClientTasksCapabilitySchema = looseObject({
  /**
   * Present if the client supports listing tasks.
   */
  list: AssertObjectSchema.optional(),
  /**
   * Present if the client supports cancelling tasks.
   */
  cancel: AssertObjectSchema.optional(),
  /**
   * Capabilities for task creation on specific request types.
   */
  requests: looseObject({
    /**
     * Task support for sampling requests.
     */
    sampling: looseObject({
      createMessage: AssertObjectSchema.optional()
    }).optional(),
    /**
     * Task support for elicitation requests.
     */
    elicitation: looseObject({
      create: AssertObjectSchema.optional()
    }).optional()
  }).optional()
});
var ServerTasksCapabilitySchema = looseObject({
  /**
   * Present if the server supports listing tasks.
   */
  list: AssertObjectSchema.optional(),
  /**
   * Present if the server supports cancelling tasks.
   */
  cancel: AssertObjectSchema.optional(),
  /**
   * Capabilities for task creation on specific request types.
   */
  requests: looseObject({
    /**
     * Task support for tool requests.
     */
    tools: looseObject({
      call: AssertObjectSchema.optional()
    }).optional()
  }).optional()
});
var ClientCapabilitiesSchema = object2({
  /**
   * Experimental, non-standard capabilities that the client supports.
   */
  experimental: record(string2(), AssertObjectSchema).optional(),
  /**
   * Present if the client supports sampling from an LLM.
   */
  sampling: object2({
    /**
     * Present if the client supports context inclusion via includeContext parameter.
     * If not declared, servers SHOULD only use `includeContext: "none"` (or omit it).
     */
    context: AssertObjectSchema.optional(),
    /**
     * Present if the client supports tool use via tools and toolChoice parameters.
     */
    tools: AssertObjectSchema.optional()
  }).optional(),
  /**
   * Present if the client supports eliciting user input.
   */
  elicitation: ElicitationCapabilitySchema.optional(),
  /**
   * Present if the client supports listing roots.
   */
  roots: object2({
    /**
     * Whether the client supports issuing notifications for changes to the roots list.
     */
    listChanged: boolean2().optional()
  }).optional(),
  /**
   * Present if the client supports task creation.
   */
  tasks: ClientTasksCapabilitySchema.optional(),
  /**
   * Extensions that the client supports. Keys are extension identifiers (vendor-prefix/extension-name).
   */
  extensions: record(string2(), AssertObjectSchema).optional()
});
var InitializeRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The latest version of the Model Context Protocol that the client supports. The client MAY decide to support older versions as well.
   */
  protocolVersion: string2(),
  capabilities: ClientCapabilitiesSchema,
  clientInfo: ImplementationSchema
});
var InitializeRequestSchema = RequestSchema.extend({
  method: literal("initialize"),
  params: InitializeRequestParamsSchema
});
var ServerCapabilitiesSchema = object2({
  /**
   * Experimental, non-standard capabilities that the server supports.
   */
  experimental: record(string2(), AssertObjectSchema).optional(),
  /**
   * Present if the server supports sending log messages to the client.
   */
  logging: AssertObjectSchema.optional(),
  /**
   * Present if the server supports sending completions to the client.
   */
  completions: AssertObjectSchema.optional(),
  /**
   * Present if the server offers any prompt templates.
   */
  prompts: object2({
    /**
     * Whether this server supports issuing notifications for changes to the prompt list.
     */
    listChanged: boolean2().optional()
  }).optional(),
  /**
   * Present if the server offers any resources to read.
   */
  resources: object2({
    /**
     * Whether this server supports clients subscribing to resource updates.
     */
    subscribe: boolean2().optional(),
    /**
     * Whether this server supports issuing notifications for changes to the resource list.
     */
    listChanged: boolean2().optional()
  }).optional(),
  /**
   * Present if the server offers any tools to call.
   */
  tools: object2({
    /**
     * Whether this server supports issuing notifications for changes to the tool list.
     */
    listChanged: boolean2().optional()
  }).optional(),
  /**
   * Present if the server supports task creation.
   */
  tasks: ServerTasksCapabilitySchema.optional(),
  /**
   * Extensions that the server supports. Keys are extension identifiers (vendor-prefix/extension-name).
   */
  extensions: record(string2(), AssertObjectSchema).optional()
});
var InitializeResultSchema = ResultSchema.extend({
  /**
   * The version of the Model Context Protocol that the server wants to use. This may not match the version that the client requested. If the client cannot support this version, it MUST disconnect.
   */
  protocolVersion: string2(),
  capabilities: ServerCapabilitiesSchema,
  serverInfo: ImplementationSchema,
  /**
   * Instructions describing how to use the server and its features.
   *
   * This can be used by clients to improve the LLM's understanding of available tools, resources, etc. It can be thought of like a "hint" to the model. For example, this information MAY be added to the system prompt.
   */
  instructions: string2().optional()
});
var InitializedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/initialized"),
  params: NotificationsParamsSchema.optional()
});
var PingRequestSchema = RequestSchema.extend({
  method: literal("ping"),
  params: BaseRequestParamsSchema.optional()
});
var ProgressSchema = object2({
  /**
   * The progress thus far. This should increase every time progress is made, even if the total is unknown.
   */
  progress: number2(),
  /**
   * Total number of items to process (or total progress required), if known.
   */
  total: optional(number2()),
  /**
   * An optional message describing the current progress.
   */
  message: optional(string2())
});
var ProgressNotificationParamsSchema = object2({
  ...NotificationsParamsSchema.shape,
  ...ProgressSchema.shape,
  /**
   * The progress token which was given in the initial request, used to associate this notification with the request that is proceeding.
   */
  progressToken: ProgressTokenSchema
});
var ProgressNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/progress"),
  params: ProgressNotificationParamsSchema
});
var PaginatedRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * An opaque token representing the current pagination position.
   * If provided, the server should return results starting after this cursor.
   */
  cursor: CursorSchema.optional()
});
var PaginatedRequestSchema = RequestSchema.extend({
  params: PaginatedRequestParamsSchema.optional()
});
var PaginatedResultSchema = ResultSchema.extend({
  /**
   * An opaque token representing the pagination position after the last returned result.
   * If present, there may be more results available.
   */
  nextCursor: CursorSchema.optional()
});
var TaskStatusSchema = _enum(["working", "input_required", "completed", "failed", "cancelled"]);
var TaskSchema = object2({
  taskId: string2(),
  status: TaskStatusSchema,
  /**
   * Time in milliseconds to keep task results available after completion.
   * If null, the task has unlimited lifetime until manually cleaned up.
   */
  ttl: union([number2(), _null3()]),
  /**
   * ISO 8601 timestamp when the task was created.
   */
  createdAt: string2(),
  /**
   * ISO 8601 timestamp when the task was last updated.
   */
  lastUpdatedAt: string2(),
  pollInterval: optional(number2()),
  /**
   * Optional diagnostic message for failed tasks or other status information.
   */
  statusMessage: optional(string2())
});
var CreateTaskResultSchema = ResultSchema.extend({
  task: TaskSchema
});
var TaskStatusNotificationParamsSchema = NotificationsParamsSchema.merge(TaskSchema);
var TaskStatusNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/tasks/status"),
  params: TaskStatusNotificationParamsSchema
});
var GetTaskRequestSchema = RequestSchema.extend({
  method: literal("tasks/get"),
  params: BaseRequestParamsSchema.extend({
    taskId: string2()
  })
});
var GetTaskResultSchema = ResultSchema.merge(TaskSchema);
var GetTaskPayloadRequestSchema = RequestSchema.extend({
  method: literal("tasks/result"),
  params: BaseRequestParamsSchema.extend({
    taskId: string2()
  })
});
var GetTaskPayloadResultSchema = ResultSchema.loose();
var ListTasksRequestSchema = PaginatedRequestSchema.extend({
  method: literal("tasks/list")
});
var ListTasksResultSchema = PaginatedResultSchema.extend({
  tasks: array(TaskSchema)
});
var CancelTaskRequestSchema = RequestSchema.extend({
  method: literal("tasks/cancel"),
  params: BaseRequestParamsSchema.extend({
    taskId: string2()
  })
});
var CancelTaskResultSchema = ResultSchema.merge(TaskSchema);
var ResourceContentsSchema = object2({
  /**
   * The URI of this resource.
   */
  uri: string2(),
  /**
   * The MIME type of this resource, if known.
   */
  mimeType: optional(string2()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var TextResourceContentsSchema = ResourceContentsSchema.extend({
  /**
   * The text of the item. This must only be set if the item can actually be represented as text (not binary data).
   */
  text: string2()
});
var Base64Schema = string2().refine((val) => {
  try {
    atob(val);
    return true;
  } catch {
    return false;
  }
}, { message: "Invalid Base64 string" });
var BlobResourceContentsSchema = ResourceContentsSchema.extend({
  /**
   * A base64-encoded string representing the binary data of the item.
   */
  blob: Base64Schema
});
var RoleSchema = _enum(["user", "assistant"]);
var AnnotationsSchema = object2({
  /**
   * Intended audience(s) for the resource.
   */
  audience: array(RoleSchema).optional(),
  /**
   * Importance hint for the resource, from 0 (least) to 1 (most).
   */
  priority: number2().min(0).max(1).optional(),
  /**
   * ISO 8601 timestamp for the most recent modification.
   */
  lastModified: iso_exports.datetime({ offset: true }).optional()
});
var ResourceSchema = object2({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * The URI of this resource.
   */
  uri: string2(),
  /**
   * A description of what this resource represents.
   *
   * This can be used by clients to improve the LLM's understanding of available resources. It can be thought of like a "hint" to the model.
   */
  description: optional(string2()),
  /**
   * The MIME type of this resource, if known.
   */
  mimeType: optional(string2()),
  /**
   * The size of the raw resource content, in bytes (i.e., before base64 encoding or any tokenization), if known.
   *
   * This can be used by Hosts to display file sizes and estimate context window usage.
   */
  size: optional(number2()),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: optional(looseObject({}))
});
var ResourceTemplateSchema = object2({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * A URI template (according to RFC 6570) that can be used to construct resource URIs.
   */
  uriTemplate: string2(),
  /**
   * A description of what this template is for.
   *
   * This can be used by clients to improve the LLM's understanding of available resources. It can be thought of like a "hint" to the model.
   */
  description: optional(string2()),
  /**
   * The MIME type for all resources that match this template. This should only be included if all resources matching this template have the same type.
   */
  mimeType: optional(string2()),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: optional(looseObject({}))
});
var ListResourcesRequestSchema = PaginatedRequestSchema.extend({
  method: literal("resources/list")
});
var ListResourcesResultSchema = PaginatedResultSchema.extend({
  resources: array(ResourceSchema)
});
var ListResourceTemplatesRequestSchema = PaginatedRequestSchema.extend({
  method: literal("resources/templates/list")
});
var ListResourceTemplatesResultSchema = PaginatedResultSchema.extend({
  resourceTemplates: array(ResourceTemplateSchema)
});
var ResourceRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The URI of the resource to read. The URI can use any protocol; it is up to the server how to interpret it.
   *
   * @format uri
   */
  uri: string2()
});
var ReadResourceRequestParamsSchema = ResourceRequestParamsSchema;
var ReadResourceRequestSchema = RequestSchema.extend({
  method: literal("resources/read"),
  params: ReadResourceRequestParamsSchema
});
var ReadResourceResultSchema = ResultSchema.extend({
  contents: array(union([TextResourceContentsSchema, BlobResourceContentsSchema]))
});
var ResourceListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/resources/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var SubscribeRequestParamsSchema = ResourceRequestParamsSchema;
var SubscribeRequestSchema = RequestSchema.extend({
  method: literal("resources/subscribe"),
  params: SubscribeRequestParamsSchema
});
var UnsubscribeRequestParamsSchema = ResourceRequestParamsSchema;
var UnsubscribeRequestSchema = RequestSchema.extend({
  method: literal("resources/unsubscribe"),
  params: UnsubscribeRequestParamsSchema
});
var ResourceUpdatedNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The URI of the resource that has been updated. This might be a sub-resource of the one that the client actually subscribed to.
   */
  uri: string2()
});
var ResourceUpdatedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/resources/updated"),
  params: ResourceUpdatedNotificationParamsSchema
});
var PromptArgumentSchema = object2({
  /**
   * The name of the argument.
   */
  name: string2(),
  /**
   * A human-readable description of the argument.
   */
  description: optional(string2()),
  /**
   * Whether this argument must be provided.
   */
  required: optional(boolean2())
});
var PromptSchema = object2({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * An optional description of what this prompt provides
   */
  description: optional(string2()),
  /**
   * A list of arguments to use for templating the prompt.
   */
  arguments: optional(array(PromptArgumentSchema)),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: optional(looseObject({}))
});
var ListPromptsRequestSchema = PaginatedRequestSchema.extend({
  method: literal("prompts/list")
});
var ListPromptsResultSchema = PaginatedResultSchema.extend({
  prompts: array(PromptSchema)
});
var GetPromptRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The name of the prompt or prompt template.
   */
  name: string2(),
  /**
   * Arguments to use for templating the prompt.
   */
  arguments: record(string2(), string2()).optional()
});
var GetPromptRequestSchema = RequestSchema.extend({
  method: literal("prompts/get"),
  params: GetPromptRequestParamsSchema
});
var TextContentSchema = object2({
  type: literal("text"),
  /**
   * The text content of the message.
   */
  text: string2(),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var ImageContentSchema = object2({
  type: literal("image"),
  /**
   * The base64-encoded image data.
   */
  data: Base64Schema,
  /**
   * The MIME type of the image. Different providers may support different image types.
   */
  mimeType: string2(),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var AudioContentSchema = object2({
  type: literal("audio"),
  /**
   * The base64-encoded audio data.
   */
  data: Base64Schema,
  /**
   * The MIME type of the audio. Different providers may support different audio types.
   */
  mimeType: string2(),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var ToolUseContentSchema = object2({
  type: literal("tool_use"),
  /**
   * The name of the tool to invoke.
   * Must match a tool name from the request's tools array.
   */
  name: string2(),
  /**
   * Unique identifier for this tool call.
   * Used to correlate with ToolResultContent in subsequent messages.
   */
  id: string2(),
  /**
   * Arguments to pass to the tool.
   * Must conform to the tool's inputSchema.
   */
  input: record(string2(), unknown()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var EmbeddedResourceSchema = object2({
  type: literal("resource"),
  resource: union([TextResourceContentsSchema, BlobResourceContentsSchema]),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var ResourceLinkSchema = ResourceSchema.extend({
  type: literal("resource_link")
});
var ContentBlockSchema = union([
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  ResourceLinkSchema,
  EmbeddedResourceSchema
]);
var PromptMessageSchema = object2({
  role: RoleSchema,
  content: ContentBlockSchema
});
var GetPromptResultSchema = ResultSchema.extend({
  /**
   * An optional description for the prompt.
   */
  description: string2().optional(),
  messages: array(PromptMessageSchema)
});
var PromptListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/prompts/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var ToolAnnotationsSchema = object2({
  /**
   * A human-readable title for the tool.
   */
  title: string2().optional(),
  /**
   * If true, the tool does not modify its environment.
   *
   * Default: false
   */
  readOnlyHint: boolean2().optional(),
  /**
   * If true, the tool may perform destructive updates to its environment.
   * If false, the tool performs only additive updates.
   *
   * (This property is meaningful only when `readOnlyHint == false`)
   *
   * Default: true
   */
  destructiveHint: boolean2().optional(),
  /**
   * If true, calling the tool repeatedly with the same arguments
   * will have no additional effect on the its environment.
   *
   * (This property is meaningful only when `readOnlyHint == false`)
   *
   * Default: false
   */
  idempotentHint: boolean2().optional(),
  /**
   * If true, this tool may interact with an "open world" of external
   * entities. If false, the tool's domain of interaction is closed.
   * For example, the world of a web search tool is open, whereas that
   * of a memory tool is not.
   *
   * Default: true
   */
  openWorldHint: boolean2().optional()
});
var ToolExecutionSchema = object2({
  /**
   * Indicates the tool's preference for task-augmented execution.
   * - "required": Clients MUST invoke the tool as a task
   * - "optional": Clients MAY invoke the tool as a task or normal request
   * - "forbidden": Clients MUST NOT attempt to invoke the tool as a task
   *
   * If not present, defaults to "forbidden".
   */
  taskSupport: _enum(["required", "optional", "forbidden"]).optional()
});
var ToolSchema = object2({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * A human-readable description of the tool.
   */
  description: string2().optional(),
  /**
   * A JSON Schema 2020-12 object defining the expected parameters for the tool.
   * Must have type: 'object' at the root level per MCP spec.
   */
  inputSchema: object2({
    type: literal("object"),
    properties: record(string2(), AssertObjectSchema).optional(),
    required: array(string2()).optional()
  }).catchall(unknown()),
  /**
   * An optional JSON Schema 2020-12 object defining the structure of the tool's output
   * returned in the structuredContent field of a CallToolResult.
   * Must have type: 'object' at the root level per MCP spec.
   */
  outputSchema: object2({
    type: literal("object"),
    properties: record(string2(), AssertObjectSchema).optional(),
    required: array(string2()).optional()
  }).catchall(unknown()).optional(),
  /**
   * Optional additional tool information.
   */
  annotations: ToolAnnotationsSchema.optional(),
  /**
   * Execution-related properties for this tool.
   */
  execution: ToolExecutionSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var ListToolsRequestSchema = PaginatedRequestSchema.extend({
  method: literal("tools/list")
});
var ListToolsResultSchema = PaginatedResultSchema.extend({
  tools: array(ToolSchema)
});
var CallToolResultSchema = ResultSchema.extend({
  /**
   * A list of content objects that represent the result of the tool call.
   *
   * If the Tool does not define an outputSchema, this field MUST be present in the result.
   * For backwards compatibility, this field is always present, but it may be empty.
   */
  content: array(ContentBlockSchema).default([]),
  /**
   * An object containing structured tool output.
   *
   * If the Tool defines an outputSchema, this field MUST be present in the result, and contain a JSON object that matches the schema.
   */
  structuredContent: record(string2(), unknown()).optional(),
  /**
   * Whether the tool call ended in an error.
   *
   * If not set, this is assumed to be false (the call was successful).
   *
   * Any errors that originate from the tool SHOULD be reported inside the result
   * object, with `isError` set to true, _not_ as an MCP protocol-level error
   * response. Otherwise, the LLM would not be able to see that an error occurred
   * and self-correct.
   *
   * However, any errors in _finding_ the tool, an error indicating that the
   * server does not support tool calls, or any other exceptional conditions,
   * should be reported as an MCP error response.
   */
  isError: boolean2().optional()
});
var CompatibilityCallToolResultSchema = CallToolResultSchema.or(ResultSchema.extend({
  toolResult: unknown()
}));
var CallToolRequestParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  /**
   * The name of the tool to call.
   */
  name: string2(),
  /**
   * Arguments to pass to the tool.
   */
  arguments: record(string2(), unknown()).optional()
});
var CallToolRequestSchema = RequestSchema.extend({
  method: literal("tools/call"),
  params: CallToolRequestParamsSchema
});
var ToolListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/tools/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var ListChangedOptionsBaseSchema = object2({
  /**
   * If true, the list will be refreshed automatically when a list changed notification is received.
   * The callback will be called with the updated list.
   *
   * If false, the callback will be called with null items, allowing manual refresh.
   *
   * @default true
   */
  autoRefresh: boolean2().default(true),
  /**
   * Debounce time in milliseconds for list changed notification processing.
   *
   * Multiple notifications received within this timeframe will only trigger one refresh.
   * Set to 0 to disable debouncing.
   *
   * @default 300
   */
  debounceMs: number2().int().nonnegative().default(300)
});
var LoggingLevelSchema = _enum(["debug", "info", "notice", "warning", "error", "critical", "alert", "emergency"]);
var SetLevelRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The level of logging that the client wants to receive from the server. The server should send all logs at this level and higher (i.e., more severe) to the client as notifications/logging/message.
   */
  level: LoggingLevelSchema
});
var SetLevelRequestSchema = RequestSchema.extend({
  method: literal("logging/setLevel"),
  params: SetLevelRequestParamsSchema
});
var LoggingMessageNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The severity of this log message.
   */
  level: LoggingLevelSchema,
  /**
   * An optional name of the logger issuing this message.
   */
  logger: string2().optional(),
  /**
   * The data to be logged, such as a string message or an object. Any JSON serializable type is allowed here.
   */
  data: unknown()
});
var LoggingMessageNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/message"),
  params: LoggingMessageNotificationParamsSchema
});
var ModelHintSchema = object2({
  /**
   * A hint for a model name.
   */
  name: string2().optional()
});
var ModelPreferencesSchema = object2({
  /**
   * Optional hints to use for model selection.
   */
  hints: array(ModelHintSchema).optional(),
  /**
   * How much to prioritize cost when selecting a model.
   */
  costPriority: number2().min(0).max(1).optional(),
  /**
   * How much to prioritize sampling speed (latency) when selecting a model.
   */
  speedPriority: number2().min(0).max(1).optional(),
  /**
   * How much to prioritize intelligence and capabilities when selecting a model.
   */
  intelligencePriority: number2().min(0).max(1).optional()
});
var ToolChoiceSchema = object2({
  /**
   * Controls when tools are used:
   * - "auto": Model decides whether to use tools (default)
   * - "required": Model MUST use at least one tool before completing
   * - "none": Model MUST NOT use any tools
   */
  mode: _enum(["auto", "required", "none"]).optional()
});
var ToolResultContentSchema = object2({
  type: literal("tool_result"),
  toolUseId: string2().describe("The unique identifier for the corresponding tool call."),
  content: array(ContentBlockSchema).default([]),
  structuredContent: object2({}).loose().optional(),
  isError: boolean2().optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var SamplingContentSchema = discriminatedUnion("type", [TextContentSchema, ImageContentSchema, AudioContentSchema]);
var SamplingMessageContentBlockSchema = discriminatedUnion("type", [
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  ToolUseContentSchema,
  ToolResultContentSchema
]);
var SamplingMessageSchema = object2({
  role: RoleSchema,
  content: union([SamplingMessageContentBlockSchema, array(SamplingMessageContentBlockSchema)]),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var CreateMessageRequestParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  messages: array(SamplingMessageSchema),
  /**
   * The server's preferences for which model to select. The client MAY modify or omit this request.
   */
  modelPreferences: ModelPreferencesSchema.optional(),
  /**
   * An optional system prompt the server wants to use for sampling. The client MAY modify or omit this prompt.
   */
  systemPrompt: string2().optional(),
  /**
   * A request to include context from one or more MCP servers (including the caller), to be attached to the prompt.
   * The client MAY ignore this request.
   *
   * Default is "none". Values "thisServer" and "allServers" are soft-deprecated. Servers SHOULD only use these values if the client
   * declares ClientCapabilities.sampling.context. These values may be removed in future spec releases.
   */
  includeContext: _enum(["none", "thisServer", "allServers"]).optional(),
  temperature: number2().optional(),
  /**
   * The requested maximum number of tokens to sample (to prevent runaway completions).
   *
   * The client MAY choose to sample fewer tokens than the requested maximum.
   */
  maxTokens: number2().int(),
  stopSequences: array(string2()).optional(),
  /**
   * Optional metadata to pass through to the LLM provider. The format of this metadata is provider-specific.
   */
  metadata: AssertObjectSchema.optional(),
  /**
   * Tools that the model may use during generation.
   * The client MUST return an error if this field is provided but ClientCapabilities.sampling.tools is not declared.
   */
  tools: array(ToolSchema).optional(),
  /**
   * Controls how the model uses tools.
   * The client MUST return an error if this field is provided but ClientCapabilities.sampling.tools is not declared.
   * Default is `{ mode: "auto" }`.
   */
  toolChoice: ToolChoiceSchema.optional()
});
var CreateMessageRequestSchema = RequestSchema.extend({
  method: literal("sampling/createMessage"),
  params: CreateMessageRequestParamsSchema
});
var CreateMessageResultSchema = ResultSchema.extend({
  /**
   * The name of the model that generated the message.
   */
  model: string2(),
  /**
   * The reason why sampling stopped, if known.
   *
   * Standard values:
   * - "endTurn": Natural end of the assistant's turn
   * - "stopSequence": A stop sequence was encountered
   * - "maxTokens": Maximum token limit was reached
   *
   * This field is an open string to allow for provider-specific stop reasons.
   */
  stopReason: optional(_enum(["endTurn", "stopSequence", "maxTokens"]).or(string2())),
  role: RoleSchema,
  /**
   * Response content. Single content block (text, image, or audio).
   */
  content: SamplingContentSchema
});
var CreateMessageResultWithToolsSchema = ResultSchema.extend({
  /**
   * The name of the model that generated the message.
   */
  model: string2(),
  /**
   * The reason why sampling stopped, if known.
   *
   * Standard values:
   * - "endTurn": Natural end of the assistant's turn
   * - "stopSequence": A stop sequence was encountered
   * - "maxTokens": Maximum token limit was reached
   * - "toolUse": The model wants to use one or more tools
   *
   * This field is an open string to allow for provider-specific stop reasons.
   */
  stopReason: optional(_enum(["endTurn", "stopSequence", "maxTokens", "toolUse"]).or(string2())),
  role: RoleSchema,
  /**
   * Response content. May be a single block or array. May include ToolUseContent if stopReason is "toolUse".
   */
  content: union([SamplingMessageContentBlockSchema, array(SamplingMessageContentBlockSchema)])
});
var BooleanSchemaSchema = object2({
  type: literal("boolean"),
  title: string2().optional(),
  description: string2().optional(),
  default: boolean2().optional()
});
var StringSchemaSchema = object2({
  type: literal("string"),
  title: string2().optional(),
  description: string2().optional(),
  minLength: number2().optional(),
  maxLength: number2().optional(),
  format: _enum(["email", "uri", "date", "date-time"]).optional(),
  default: string2().optional()
});
var NumberSchemaSchema = object2({
  type: _enum(["number", "integer"]),
  title: string2().optional(),
  description: string2().optional(),
  minimum: number2().optional(),
  maximum: number2().optional(),
  default: number2().optional()
});
var UntitledSingleSelectEnumSchemaSchema = object2({
  type: literal("string"),
  title: string2().optional(),
  description: string2().optional(),
  enum: array(string2()),
  default: string2().optional()
});
var TitledSingleSelectEnumSchemaSchema = object2({
  type: literal("string"),
  title: string2().optional(),
  description: string2().optional(),
  oneOf: array(object2({
    const: string2(),
    title: string2()
  })),
  default: string2().optional()
});
var LegacyTitledEnumSchemaSchema = object2({
  type: literal("string"),
  title: string2().optional(),
  description: string2().optional(),
  enum: array(string2()),
  enumNames: array(string2()).optional(),
  default: string2().optional()
});
var SingleSelectEnumSchemaSchema = union([UntitledSingleSelectEnumSchemaSchema, TitledSingleSelectEnumSchemaSchema]);
var UntitledMultiSelectEnumSchemaSchema = object2({
  type: literal("array"),
  title: string2().optional(),
  description: string2().optional(),
  minItems: number2().optional(),
  maxItems: number2().optional(),
  items: object2({
    type: literal("string"),
    enum: array(string2())
  }),
  default: array(string2()).optional()
});
var TitledMultiSelectEnumSchemaSchema = object2({
  type: literal("array"),
  title: string2().optional(),
  description: string2().optional(),
  minItems: number2().optional(),
  maxItems: number2().optional(),
  items: object2({
    anyOf: array(object2({
      const: string2(),
      title: string2()
    }))
  }),
  default: array(string2()).optional()
});
var MultiSelectEnumSchemaSchema = union([UntitledMultiSelectEnumSchemaSchema, TitledMultiSelectEnumSchemaSchema]);
var EnumSchemaSchema = union([LegacyTitledEnumSchemaSchema, SingleSelectEnumSchemaSchema, MultiSelectEnumSchemaSchema]);
var PrimitiveSchemaDefinitionSchema = union([EnumSchemaSchema, BooleanSchemaSchema, StringSchemaSchema, NumberSchemaSchema]);
var ElicitRequestFormParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  /**
   * The elicitation mode.
   *
   * Optional for backward compatibility. Clients MUST treat missing mode as "form".
   */
  mode: literal("form").optional(),
  /**
   * The message to present to the user describing what information is being requested.
   */
  message: string2(),
  /**
   * A restricted subset of JSON Schema.
   * Only top-level properties are allowed, without nesting.
   */
  requestedSchema: object2({
    type: literal("object"),
    properties: record(string2(), PrimitiveSchemaDefinitionSchema),
    required: array(string2()).optional()
  })
});
var ElicitRequestURLParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  /**
   * The elicitation mode.
   */
  mode: literal("url"),
  /**
   * The message to present to the user explaining why the interaction is needed.
   */
  message: string2(),
  /**
   * The ID of the elicitation, which must be unique within the context of the server.
   * The client MUST treat this ID as an opaque value.
   */
  elicitationId: string2(),
  /**
   * The URL that the user should navigate to.
   */
  url: string2().url()
});
var ElicitRequestParamsSchema = union([ElicitRequestFormParamsSchema, ElicitRequestURLParamsSchema]);
var ElicitRequestSchema = RequestSchema.extend({
  method: literal("elicitation/create"),
  params: ElicitRequestParamsSchema
});
var ElicitationCompleteNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The ID of the elicitation that completed.
   */
  elicitationId: string2()
});
var ElicitationCompleteNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/elicitation/complete"),
  params: ElicitationCompleteNotificationParamsSchema
});
var ElicitResultSchema = ResultSchema.extend({
  /**
   * The user action in response to the elicitation.
   * - "accept": User submitted the form/confirmed the action
   * - "decline": User explicitly decline the action
   * - "cancel": User dismissed without making an explicit choice
   */
  action: _enum(["accept", "decline", "cancel"]),
  /**
   * The submitted form data, only present when action is "accept".
   * Contains values matching the requested schema.
   * Per MCP spec, content is "typically omitted" for decline/cancel actions.
   * We normalize null to undefined for leniency while maintaining type compatibility.
   */
  content: preprocess((val) => val === null ? void 0 : val, record(string2(), union([string2(), number2(), boolean2(), array(string2())])).optional())
});
var ResourceTemplateReferenceSchema = object2({
  type: literal("ref/resource"),
  /**
   * The URI or URI template of the resource.
   */
  uri: string2()
});
var PromptReferenceSchema = object2({
  type: literal("ref/prompt"),
  /**
   * The name of the prompt or prompt template
   */
  name: string2()
});
var CompleteRequestParamsSchema = BaseRequestParamsSchema.extend({
  ref: union([PromptReferenceSchema, ResourceTemplateReferenceSchema]),
  /**
   * The argument's information
   */
  argument: object2({
    /**
     * The name of the argument
     */
    name: string2(),
    /**
     * The value of the argument to use for completion matching.
     */
    value: string2()
  }),
  context: object2({
    /**
     * Previously-resolved variables in a URI template or prompt.
     */
    arguments: record(string2(), string2()).optional()
  }).optional()
});
var CompleteRequestSchema = RequestSchema.extend({
  method: literal("completion/complete"),
  params: CompleteRequestParamsSchema
});
var CompleteResultSchema = ResultSchema.extend({
  completion: looseObject({
    /**
     * An array of completion values. Must not exceed 100 items.
     */
    values: array(string2()).max(100),
    /**
     * The total number of completion options available. This can exceed the number of values actually sent in the response.
     */
    total: optional(number2().int()),
    /**
     * Indicates whether there are additional completion options beyond those provided in the current response, even if the exact total is unknown.
     */
    hasMore: optional(boolean2())
  })
});
var RootSchema = object2({
  /**
   * The URI identifying the root. This *must* start with file:// for now.
   */
  uri: string2().startsWith("file://"),
  /**
   * An optional name for the root.
   */
  name: string2().optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string2(), unknown()).optional()
});
var ListRootsRequestSchema = RequestSchema.extend({
  method: literal("roots/list"),
  params: BaseRequestParamsSchema.optional()
});
var ListRootsResultSchema = ResultSchema.extend({
  roots: array(RootSchema)
});
var RootsListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/roots/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var ClientRequestSchema = union([
  PingRequestSchema,
  InitializeRequestSchema,
  CompleteRequestSchema,
  SetLevelRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
  SubscribeRequestSchema,
  UnsubscribeRequestSchema,
  CallToolRequestSchema,
  ListToolsRequestSchema,
  GetTaskRequestSchema,
  GetTaskPayloadRequestSchema,
  ListTasksRequestSchema,
  CancelTaskRequestSchema
]);
var ClientNotificationSchema = union([
  CancelledNotificationSchema,
  ProgressNotificationSchema,
  InitializedNotificationSchema,
  RootsListChangedNotificationSchema,
  TaskStatusNotificationSchema
]);
var ClientResultSchema = union([
  EmptyResultSchema,
  CreateMessageResultSchema,
  CreateMessageResultWithToolsSchema,
  ElicitResultSchema,
  ListRootsResultSchema,
  GetTaskResultSchema,
  ListTasksResultSchema,
  CreateTaskResultSchema
]);
var ServerRequestSchema = union([
  PingRequestSchema,
  CreateMessageRequestSchema,
  ElicitRequestSchema,
  ListRootsRequestSchema,
  GetTaskRequestSchema,
  GetTaskPayloadRequestSchema,
  ListTasksRequestSchema,
  CancelTaskRequestSchema
]);
var ServerNotificationSchema = union([
  CancelledNotificationSchema,
  ProgressNotificationSchema,
  LoggingMessageNotificationSchema,
  ResourceUpdatedNotificationSchema,
  ResourceListChangedNotificationSchema,
  ToolListChangedNotificationSchema,
  PromptListChangedNotificationSchema,
  TaskStatusNotificationSchema,
  ElicitationCompleteNotificationSchema
]);
var ServerResultSchema = union([
  EmptyResultSchema,
  InitializeResultSchema,
  CompleteResultSchema,
  GetPromptResultSchema,
  ListPromptsResultSchema,
  ListResourcesResultSchema,
  ListResourceTemplatesResultSchema,
  ReadResourceResultSchema,
  CallToolResultSchema,
  ListToolsResultSchema,
  GetTaskResultSchema,
  ListTasksResultSchema,
  CreateTaskResultSchema
]);
var McpError = class _McpError extends Error {
  constructor(code, message, data) {
    super(`MCP error ${code}: ${message}`);
    this.code = code;
    this.data = data;
    this.name = "McpError";
  }
  /**
   * Factory method to create the appropriate error type based on the error code and data
   */
  static fromError(code, message, data) {
    if (code === ErrorCode.UrlElicitationRequired && data) {
      const errorData = data;
      if (errorData.elicitations) {
        return new UrlElicitationRequiredError(errorData.elicitations, message);
      }
    }
    return new _McpError(code, message, data);
  }
};
var UrlElicitationRequiredError = class extends McpError {
  constructor(elicitations, message = `URL elicitation${elicitations.length > 1 ? "s" : ""} required`) {
    super(ErrorCode.UrlElicitationRequired, message, {
      elicitations
    });
  }
  get elicitations() {
    return this.data?.elicitations ?? [];
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/experimental/tasks/interfaces.js
function isTerminal(status) {
  return status === "completed" || status === "failed" || status === "cancelled";
}

// node_modules/zod-to-json-schema/dist/esm/Options.js
var ignoreOverride = Symbol("Let zodToJsonSchema decide on which parser to use");

// node_modules/zod-to-json-schema/dist/esm/parsers/string.js
var ALPHA_NUMERIC = new Set("ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvxyz0123456789");

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/zod-json-schema-compat.js
function getMethodLiteral(schema) {
  const shape = getObjectShape(schema);
  const methodSchema = shape?.method;
  if (!methodSchema) {
    throw new Error("Schema is missing a method literal");
  }
  const value = getLiteralValue(methodSchema);
  if (typeof value !== "string") {
    throw new Error("Schema method literal must be a string");
  }
  return value;
}
function parseWithCompat(schema, data) {
  const result = safeParse2(schema, data);
  if (!result.success) {
    throw result.error;
  }
  return result.data;
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/shared/protocol.js
var DEFAULT_REQUEST_TIMEOUT_MSEC = 6e4;
var Protocol = class {
  constructor(_options) {
    this._options = _options;
    this._requestMessageId = 0;
    this._requestHandlers = /* @__PURE__ */ new Map();
    this._requestHandlerAbortControllers = /* @__PURE__ */ new Map();
    this._notificationHandlers = /* @__PURE__ */ new Map();
    this._responseHandlers = /* @__PURE__ */ new Map();
    this._progressHandlers = /* @__PURE__ */ new Map();
    this._timeoutInfo = /* @__PURE__ */ new Map();
    this._pendingDebouncedNotifications = /* @__PURE__ */ new Set();
    this._taskProgressTokens = /* @__PURE__ */ new Map();
    this._requestResolvers = /* @__PURE__ */ new Map();
    this.setNotificationHandler(CancelledNotificationSchema, (notification) => {
      this._oncancel(notification);
    });
    this.setNotificationHandler(ProgressNotificationSchema, (notification) => {
      this._onprogress(notification);
    });
    this.setRequestHandler(
      PingRequestSchema,
      // Automatic pong by default.
      (_request) => ({})
    );
    this._taskStore = _options?.taskStore;
    this._taskMessageQueue = _options?.taskMessageQueue;
    if (this._taskStore) {
      this.setRequestHandler(GetTaskRequestSchema, async (request, extra) => {
        const task = await this._taskStore.getTask(request.params.taskId, extra.sessionId);
        if (!task) {
          throw new McpError(ErrorCode.InvalidParams, "Failed to retrieve task: Task not found");
        }
        return {
          ...task
        };
      });
      this.setRequestHandler(GetTaskPayloadRequestSchema, async (request, extra) => {
        const handleTaskResult = async () => {
          const taskId = request.params.taskId;
          if (!await this._taskStore.getTask(taskId, extra.sessionId)) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found: ${taskId}`);
          }
          if (this._taskMessageQueue) {
            let queuedMessage;
            while (queuedMessage = await this._taskMessageQueue.dequeue(taskId, extra.sessionId)) {
              if (queuedMessage.type === "response" || queuedMessage.type === "error") {
                const message = queuedMessage.message;
                const requestId = message.id;
                const resolver = this._requestResolvers.get(requestId);
                if (resolver) {
                  this._requestResolvers.delete(requestId);
                  if (queuedMessage.type === "response") {
                    resolver(message);
                  } else {
                    const errorMessage = message;
                    const error2 = new McpError(errorMessage.error.code, errorMessage.error.message, errorMessage.error.data);
                    resolver(error2);
                  }
                } else {
                  const messageType = queuedMessage.type === "response" ? "Response" : "Error";
                  this._onerror(new Error(`${messageType} handler missing for request ${requestId}`));
                }
                continue;
              }
              await this._transport?.send(queuedMessage.message, { relatedRequestId: extra.requestId });
            }
          }
          const task = await this._taskStore.getTask(taskId, extra.sessionId);
          if (!task) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found: ${taskId}`);
          }
          if (!isTerminal(task.status)) {
            await this._waitForTaskUpdate(taskId, extra.signal, extra.sessionId);
            return await handleTaskResult();
          }
          if (isTerminal(task.status)) {
            const result = await this._taskStore.getTaskResult(taskId, extra.sessionId);
            this._clearTaskQueue(taskId, extra.sessionId);
            return {
              ...result,
              _meta: {
                ...result._meta,
                [RELATED_TASK_META_KEY]: {
                  taskId
                }
              }
            };
          }
          return await handleTaskResult();
        };
        return await handleTaskResult();
      });
      this.setRequestHandler(ListTasksRequestSchema, async (request, extra) => {
        try {
          const { tasks, nextCursor } = await this._taskStore.listTasks(request.params?.cursor, extra.sessionId);
          return {
            tasks,
            nextCursor,
            _meta: {}
          };
        } catch (error2) {
          throw new McpError(ErrorCode.InvalidParams, `Failed to list tasks: ${error2 instanceof Error ? error2.message : String(error2)}`);
        }
      });
      this.setRequestHandler(CancelTaskRequestSchema, async (request, extra) => {
        try {
          const task = await this._taskStore.getTask(request.params.taskId, extra.sessionId);
          if (!task) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found: ${request.params.taskId}`);
          }
          if (isTerminal(task.status)) {
            throw new McpError(ErrorCode.InvalidParams, `Cannot cancel task in terminal status: ${task.status}`);
          }
          await this._taskStore.updateTaskStatus(request.params.taskId, "cancelled", "Client cancelled task execution.", extra.sessionId);
          this._clearTaskQueue(request.params.taskId, extra.sessionId);
          const cancelledTask = await this._taskStore.getTask(request.params.taskId, extra.sessionId);
          if (!cancelledTask) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found after cancellation: ${request.params.taskId}`);
          }
          return {
            _meta: {},
            ...cancelledTask
          };
        } catch (error2) {
          if (error2 instanceof McpError) {
            throw error2;
          }
          throw new McpError(ErrorCode.InvalidRequest, `Failed to cancel task: ${error2 instanceof Error ? error2.message : String(error2)}`);
        }
      });
    }
  }
  async _oncancel(notification) {
    if (!notification.params.requestId) {
      return;
    }
    const controller = this._requestHandlerAbortControllers.get(notification.params.requestId);
    controller?.abort(notification.params.reason);
  }
  _setupTimeout(messageId, timeout, maxTotalTimeout, onTimeout, resetTimeoutOnProgress = false) {
    this._timeoutInfo.set(messageId, {
      timeoutId: setTimeout(onTimeout, timeout),
      startTime: Date.now(),
      timeout,
      maxTotalTimeout,
      resetTimeoutOnProgress,
      onTimeout
    });
  }
  _resetTimeout(messageId) {
    const info = this._timeoutInfo.get(messageId);
    if (!info)
      return false;
    const totalElapsed = Date.now() - info.startTime;
    if (info.maxTotalTimeout && totalElapsed >= info.maxTotalTimeout) {
      this._timeoutInfo.delete(messageId);
      throw McpError.fromError(ErrorCode.RequestTimeout, "Maximum total timeout exceeded", {
        maxTotalTimeout: info.maxTotalTimeout,
        totalElapsed
      });
    }
    clearTimeout(info.timeoutId);
    info.timeoutId = setTimeout(info.onTimeout, info.timeout);
    return true;
  }
  _cleanupTimeout(messageId) {
    const info = this._timeoutInfo.get(messageId);
    if (info) {
      clearTimeout(info.timeoutId);
      this._timeoutInfo.delete(messageId);
    }
  }
  /**
   * Attaches to the given transport, starts it, and starts listening for messages.
   *
   * The Protocol object assumes ownership of the Transport, replacing any callbacks that have already been set, and expects that it is the only user of the Transport instance going forward.
   */
  async connect(transport) {
    if (this._transport) {
      throw new Error("Already connected to a transport. Call close() before connecting to a new transport, or use a separate Protocol instance per connection.");
    }
    this._transport = transport;
    const _onclose = this.transport?.onclose;
    this._transport.onclose = () => {
      _onclose?.();
      this._onclose();
    };
    const _onerror = this.transport?.onerror;
    this._transport.onerror = (error2) => {
      _onerror?.(error2);
      this._onerror(error2);
    };
    const _onmessage = this._transport?.onmessage;
    this._transport.onmessage = (message, extra) => {
      _onmessage?.(message, extra);
      if (isJSONRPCResultResponse(message) || isJSONRPCErrorResponse(message)) {
        this._onresponse(message);
      } else if (isJSONRPCRequest(message)) {
        this._onrequest(message, extra);
      } else if (isJSONRPCNotification(message)) {
        this._onnotification(message);
      } else {
        this._onerror(new Error(`Unknown message type: ${JSON.stringify(message)}`));
      }
    };
    await this._transport.start();
  }
  _onclose() {
    const responseHandlers = this._responseHandlers;
    this._responseHandlers = /* @__PURE__ */ new Map();
    this._progressHandlers.clear();
    this._taskProgressTokens.clear();
    this._pendingDebouncedNotifications.clear();
    for (const info of this._timeoutInfo.values()) {
      clearTimeout(info.timeoutId);
    }
    this._timeoutInfo.clear();
    for (const controller of this._requestHandlerAbortControllers.values()) {
      controller.abort();
    }
    this._requestHandlerAbortControllers.clear();
    const error2 = McpError.fromError(ErrorCode.ConnectionClosed, "Connection closed");
    this._transport = void 0;
    this.onclose?.();
    for (const handler of responseHandlers.values()) {
      handler(error2);
    }
  }
  _onerror(error2) {
    this.onerror?.(error2);
  }
  _onnotification(notification) {
    const handler = this._notificationHandlers.get(notification.method) ?? this.fallbackNotificationHandler;
    if (handler === void 0) {
      return;
    }
    Promise.resolve().then(() => handler(notification)).catch((error2) => this._onerror(new Error(`Uncaught error in notification handler: ${error2}`)));
  }
  _onrequest(request, extra) {
    const handler = this._requestHandlers.get(request.method) ?? this.fallbackRequestHandler;
    const capturedTransport = this._transport;
    const relatedTaskId = request.params?._meta?.[RELATED_TASK_META_KEY]?.taskId;
    const sessionId = capturedTransport?.sessionId;
    const store = this._taskStore;
    let relatedTaskFound = true;
    let relatedTaskLookup;
    if (relatedTaskId && store && this._taskMessageQueue && sessionId !== void 0) {
      relatedTaskFound = false;
      relatedTaskLookup = (async () => {
        if (!await store.getTask(relatedTaskId, sessionId)) {
          throw new McpError(ErrorCode.InvalidParams, `Task not found: ${relatedTaskId}`);
        }
        relatedTaskFound = true;
      })();
    }
    if (handler === void 0) {
      const errorResponse = {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: ErrorCode.MethodNotFound,
          message: "Method not found"
        }
      };
      if (relatedTaskId && relatedTaskLookup) {
        const queuedError = { type: "error", message: errorResponse, timestamp: Date.now() };
        relatedTaskLookup.then(() => this._enqueueTaskMessage(relatedTaskId, queuedError, sessionId), () => capturedTransport?.send(errorResponse)).catch((error2) => this._onerror(new Error(`Failed to send an error response: ${error2}`)));
      } else if (relatedTaskId && this._taskMessageQueue) {
        this._enqueueTaskMessage(relatedTaskId, {
          type: "error",
          message: errorResponse,
          timestamp: Date.now()
        }, capturedTransport?.sessionId).catch((error2) => this._onerror(new Error(`Failed to enqueue error response: ${error2}`)));
      } else {
        capturedTransport?.send(errorResponse).catch((error2) => this._onerror(new Error(`Failed to send an error response: ${error2}`)));
      }
      return;
    }
    const abortController = new AbortController();
    this._requestHandlerAbortControllers.set(request.id, abortController);
    const taskCreationParams = isTaskAugmentedRequestParams(request.params) ? request.params.task : void 0;
    const taskStore = this._taskStore ? this.requestTaskStore(request, capturedTransport?.sessionId) : void 0;
    const fullExtra = {
      signal: abortController.signal,
      sessionId: capturedTransport?.sessionId,
      _meta: request.params?._meta,
      sendNotification: async (notification) => {
        if (abortController.signal.aborted)
          return;
        const notificationOptions = { relatedRequestId: request.id };
        if (relatedTaskId) {
          notificationOptions.relatedTask = { taskId: relatedTaskId };
        }
        await this.notification(notification, notificationOptions);
      },
      sendRequest: async (r, resultSchema, options) => {
        if (abortController.signal.aborted) {
          throw new McpError(ErrorCode.ConnectionClosed, "Request was cancelled");
        }
        const requestOptions = { ...options, relatedRequestId: request.id };
        if (relatedTaskId && !requestOptions.relatedTask) {
          requestOptions.relatedTask = { taskId: relatedTaskId };
        }
        const effectiveTaskId = requestOptions.relatedTask?.taskId ?? relatedTaskId;
        if (effectiveTaskId && taskStore) {
          await taskStore.updateTaskStatus(effectiveTaskId, "input_required");
        }
        return await this.request(r, resultSchema, requestOptions);
      },
      authInfo: extra?.authInfo,
      requestId: request.id,
      requestInfo: extra?.requestInfo,
      taskId: relatedTaskId,
      taskStore,
      taskRequestedTtl: taskCreationParams?.ttl,
      closeSSEStream: extra?.closeSSEStream,
      closeStandaloneSSEStream: extra?.closeStandaloneSSEStream
    };
    (relatedTaskLookup ?? Promise.resolve()).then(() => {
      if (relatedTaskLookup && abortController.signal.aborted) {
        throw new McpError(ErrorCode.ConnectionClosed, "Request was cancelled");
      }
      if (taskCreationParams) {
        this.assertTaskHandlerCapability(request.method);
      }
    }).then(() => handler(request, fullExtra)).then(async (result) => {
      if (abortController.signal.aborted) {
        return;
      }
      const response = {
        result,
        jsonrpc: "2.0",
        id: request.id
      };
      if (relatedTaskId && this._taskMessageQueue) {
        await this._enqueueTaskMessage(relatedTaskId, {
          type: "response",
          message: response,
          timestamp: Date.now()
        }, capturedTransport?.sessionId);
      } else {
        await capturedTransport?.send(response);
      }
    }, async (error2) => {
      if (abortController.signal.aborted) {
        return;
      }
      const errorResponse = {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: Number.isSafeInteger(error2["code"]) ? error2["code"] : ErrorCode.InternalError,
          message: error2.message ?? "Internal error",
          ...error2["data"] !== void 0 && { data: error2["data"] }
        }
      };
      if (relatedTaskId && this._taskMessageQueue && relatedTaskFound) {
        await this._enqueueTaskMessage(relatedTaskId, {
          type: "error",
          message: errorResponse,
          timestamp: Date.now()
        }, capturedTransport?.sessionId);
      } else {
        await capturedTransport?.send(errorResponse);
      }
    }).catch((error2) => this._onerror(new Error(`Failed to send response: ${error2}`))).finally(() => {
      if (this._requestHandlerAbortControllers.get(request.id) === abortController) {
        this._requestHandlerAbortControllers.delete(request.id);
      }
    });
  }
  _onprogress(notification) {
    const { progressToken, ...params } = notification.params;
    const messageId = Number(progressToken);
    const handler = this._progressHandlers.get(messageId);
    if (!handler) {
      this._onerror(new Error(`Received a progress notification for an unknown token: ${JSON.stringify(notification)}`));
      return;
    }
    const responseHandler = this._responseHandlers.get(messageId);
    const timeoutInfo = this._timeoutInfo.get(messageId);
    if (timeoutInfo && responseHandler && timeoutInfo.resetTimeoutOnProgress) {
      try {
        this._resetTimeout(messageId);
      } catch (error2) {
        this._responseHandlers.delete(messageId);
        this._progressHandlers.delete(messageId);
        this._cleanupTimeout(messageId);
        responseHandler(error2);
        return;
      }
    }
    handler(params);
  }
  _onresponse(response) {
    const messageId = Number(response.id);
    const resolver = this._requestResolvers.get(messageId);
    if (resolver) {
      this._requestResolvers.delete(messageId);
      if (isJSONRPCResultResponse(response)) {
        resolver(response);
      } else {
        const error2 = new McpError(response.error.code, response.error.message, response.error.data);
        resolver(error2);
      }
      return;
    }
    const handler = this._responseHandlers.get(messageId);
    if (handler === void 0) {
      this._onerror(new Error(`Received a response for an unknown message ID: ${JSON.stringify(response)}`));
      return;
    }
    this._responseHandlers.delete(messageId);
    this._cleanupTimeout(messageId);
    let isTaskResponse = false;
    if (isJSONRPCResultResponse(response) && response.result && typeof response.result === "object") {
      const result = response.result;
      if (result.task && typeof result.task === "object") {
        const task = result.task;
        if (typeof task.taskId === "string") {
          isTaskResponse = true;
          this._taskProgressTokens.set(task.taskId, messageId);
        }
      }
    }
    if (!isTaskResponse) {
      this._progressHandlers.delete(messageId);
    }
    if (isJSONRPCResultResponse(response)) {
      handler(response);
    } else {
      const error2 = McpError.fromError(response.error.code, response.error.message, response.error.data);
      handler(error2);
    }
  }
  get transport() {
    return this._transport;
  }
  /**
   * Closes the connection.
   */
  async close() {
    await this._transport?.close();
  }
  /**
   * Sends a request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * @example
   * ```typescript
   * const stream = protocol.requestStream(request, resultSchema, options);
   * for await (const message of stream) {
   *   switch (message.type) {
   *     case 'taskCreated':
   *       console.log('Task created:', message.task.taskId);
   *       break;
   *     case 'taskStatus':
   *       console.log('Task status:', message.task.status);
   *       break;
   *     case 'result':
   *       console.log('Final result:', message.result);
   *       break;
   *     case 'error':
   *       console.error('Error:', message.error);
   *       break;
   *   }
   * }
   * ```
   *
   * @experimental Use `client.experimental.tasks.requestStream()` to access this method.
   */
  async *requestStream(request, resultSchema, options) {
    const { task } = options ?? {};
    if (!task) {
      try {
        const result = await this.request(request, resultSchema, options);
        yield { type: "result", result };
      } catch (error2) {
        yield {
          type: "error",
          error: error2 instanceof McpError ? error2 : new McpError(ErrorCode.InternalError, String(error2))
        };
      }
      return;
    }
    let taskId;
    try {
      const createResult = await this.request(request, CreateTaskResultSchema, options);
      if (createResult.task) {
        taskId = createResult.task.taskId;
        yield { type: "taskCreated", task: createResult.task };
      } else {
        throw new McpError(ErrorCode.InternalError, "Task creation did not return a task");
      }
      while (true) {
        const task2 = await this.getTask({ taskId }, options);
        yield { type: "taskStatus", task: task2 };
        if (isTerminal(task2.status)) {
          if (task2.status === "completed") {
            const result = await this.getTaskResult({ taskId }, resultSchema, options);
            yield { type: "result", result };
          } else if (task2.status === "failed") {
            yield {
              type: "error",
              error: new McpError(ErrorCode.InternalError, `Task ${taskId} failed`)
            };
          } else if (task2.status === "cancelled") {
            yield {
              type: "error",
              error: new McpError(ErrorCode.InternalError, `Task ${taskId} was cancelled`)
            };
          }
          return;
        }
        if (task2.status === "input_required") {
          const result = await this.getTaskResult({ taskId }, resultSchema, options);
          yield { type: "result", result };
          return;
        }
        const pollInterval = task2.pollInterval ?? this._options?.defaultTaskPollInterval ?? 1e3;
        await new Promise((resolve) => setTimeout(resolve, pollInterval));
        options?.signal?.throwIfAborted();
      }
    } catch (error2) {
      yield {
        type: "error",
        error: error2 instanceof McpError ? error2 : new McpError(ErrorCode.InternalError, String(error2))
      };
    }
  }
  /**
   * Sends a request and waits for a response.
   *
   * Do not use this method to emit notifications! Use notification() instead.
   */
  request(request, resultSchema, options) {
    const { relatedRequestId, resumptionToken, onresumptiontoken, task, relatedTask } = options ?? {};
    return new Promise((resolve, reject) => {
      const earlyReject = (error2) => {
        reject(error2);
      };
      if (!this._transport) {
        earlyReject(new Error("Not connected"));
        return;
      }
      if (this._options?.enforceStrictCapabilities === true) {
        try {
          this.assertCapabilityForMethod(request.method);
          if (task) {
            this.assertTaskCapability(request.method);
          }
        } catch (e) {
          earlyReject(e);
          return;
        }
      }
      options?.signal?.throwIfAborted();
      const messageId = this._requestMessageId++;
      const jsonrpcRequest = {
        ...request,
        jsonrpc: "2.0",
        id: messageId
      };
      if (options?.onprogress) {
        this._progressHandlers.set(messageId, options.onprogress);
        jsonrpcRequest.params = {
          ...request.params,
          _meta: {
            ...request.params?._meta || {},
            progressToken: messageId
          }
        };
      }
      if (task) {
        jsonrpcRequest.params = {
          ...jsonrpcRequest.params,
          task
        };
      }
      if (relatedTask) {
        jsonrpcRequest.params = {
          ...jsonrpcRequest.params,
          _meta: {
            ...jsonrpcRequest.params?._meta || {},
            [RELATED_TASK_META_KEY]: relatedTask
          }
        };
      }
      const cancel = (reason) => {
        this._responseHandlers.delete(messageId);
        this._progressHandlers.delete(messageId);
        this._cleanupTimeout(messageId);
        this._transport?.send({
          jsonrpc: "2.0",
          method: "notifications/cancelled",
          params: {
            requestId: messageId,
            reason: String(reason)
          }
        }, { relatedRequestId, resumptionToken, onresumptiontoken }).catch((error3) => this._onerror(new Error(`Failed to send cancellation: ${error3}`)));
        const error2 = reason instanceof McpError ? reason : new McpError(ErrorCode.RequestTimeout, String(reason));
        reject(error2);
      };
      this._responseHandlers.set(messageId, (response) => {
        if (options?.signal?.aborted) {
          return;
        }
        if (response instanceof Error) {
          return reject(response);
        }
        try {
          const parseResult = safeParse2(resultSchema, response.result);
          if (!parseResult.success) {
            reject(parseResult.error);
          } else {
            resolve(parseResult.data);
          }
        } catch (error2) {
          reject(error2);
        }
      });
      options?.signal?.addEventListener("abort", () => {
        cancel(options?.signal?.reason);
      });
      const timeout = options?.timeout ?? DEFAULT_REQUEST_TIMEOUT_MSEC;
      const timeoutHandler = () => cancel(McpError.fromError(ErrorCode.RequestTimeout, "Request timed out", { timeout }));
      this._setupTimeout(messageId, timeout, options?.maxTotalTimeout, timeoutHandler, options?.resetTimeoutOnProgress ?? false);
      const relatedTaskId = relatedTask?.taskId;
      if (relatedTaskId) {
        const responseResolver = (response) => {
          const handler = this._responseHandlers.get(messageId);
          if (handler) {
            handler(response);
          } else {
            this._onerror(new Error(`Response handler missing for side-channeled request ${messageId}`));
          }
        };
        this._requestResolvers.set(messageId, responseResolver);
        this._enqueueTaskMessage(relatedTaskId, {
          type: "request",
          message: jsonrpcRequest,
          timestamp: Date.now()
        }).catch((error2) => {
          this._cleanupTimeout(messageId);
          reject(error2);
        });
      } else {
        this._transport.send(jsonrpcRequest, { relatedRequestId, resumptionToken, onresumptiontoken }).catch((error2) => {
          this._cleanupTimeout(messageId);
          reject(error2);
        });
      }
    });
  }
  /**
   * Gets the current status of a task.
   *
   * @experimental Use `client.experimental.tasks.getTask()` to access this method.
   */
  async getTask(params, options) {
    return this.request({ method: "tasks/get", params }, GetTaskResultSchema, options);
  }
  /**
   * Retrieves the result of a completed task.
   *
   * @experimental Use `client.experimental.tasks.getTaskResult()` to access this method.
   */
  async getTaskResult(params, resultSchema, options) {
    return this.request({ method: "tasks/result", params }, resultSchema, options);
  }
  /**
   * Lists tasks, optionally starting from a pagination cursor.
   *
   * @experimental Use `client.experimental.tasks.listTasks()` to access this method.
   */
  async listTasks(params, options) {
    return this.request({ method: "tasks/list", params }, ListTasksResultSchema, options);
  }
  /**
   * Cancels a specific task.
   *
   * @experimental Use `client.experimental.tasks.cancelTask()` to access this method.
   */
  async cancelTask(params, options) {
    return this.request({ method: "tasks/cancel", params }, CancelTaskResultSchema, options);
  }
  /**
   * Emits a notification, which is a one-way message that does not expect a response.
   */
  async notification(notification, options) {
    if (!this._transport) {
      throw new Error("Not connected");
    }
    this.assertNotificationCapability(notification.method);
    const relatedTaskId = options?.relatedTask?.taskId;
    if (relatedTaskId) {
      const jsonrpcNotification2 = {
        ...notification,
        jsonrpc: "2.0",
        params: {
          ...notification.params,
          _meta: {
            ...notification.params?._meta || {},
            [RELATED_TASK_META_KEY]: options.relatedTask
          }
        }
      };
      await this._enqueueTaskMessage(relatedTaskId, {
        type: "notification",
        message: jsonrpcNotification2,
        timestamp: Date.now()
      });
      return;
    }
    const debouncedMethods = this._options?.debouncedNotificationMethods ?? [];
    const canDebounce = debouncedMethods.includes(notification.method) && !notification.params && !options?.relatedRequestId && !options?.relatedTask;
    if (canDebounce) {
      if (this._pendingDebouncedNotifications.has(notification.method)) {
        return;
      }
      this._pendingDebouncedNotifications.add(notification.method);
      Promise.resolve().then(() => {
        this._pendingDebouncedNotifications.delete(notification.method);
        if (!this._transport) {
          return;
        }
        let jsonrpcNotification2 = {
          ...notification,
          jsonrpc: "2.0"
        };
        if (options?.relatedTask) {
          jsonrpcNotification2 = {
            ...jsonrpcNotification2,
            params: {
              ...jsonrpcNotification2.params,
              _meta: {
                ...jsonrpcNotification2.params?._meta || {},
                [RELATED_TASK_META_KEY]: options.relatedTask
              }
            }
          };
        }
        this._transport?.send(jsonrpcNotification2, options).catch((error2) => this._onerror(error2));
      });
      return;
    }
    let jsonrpcNotification = {
      ...notification,
      jsonrpc: "2.0"
    };
    if (options?.relatedTask) {
      jsonrpcNotification = {
        ...jsonrpcNotification,
        params: {
          ...jsonrpcNotification.params,
          _meta: {
            ...jsonrpcNotification.params?._meta || {},
            [RELATED_TASK_META_KEY]: options.relatedTask
          }
        }
      };
    }
    await this._transport.send(jsonrpcNotification, options);
  }
  /**
   * Registers a handler to invoke when this protocol object receives a request with the given method.
   *
   * Note that this will replace any previous request handler for the same method.
   */
  setRequestHandler(requestSchema, handler) {
    const method = getMethodLiteral(requestSchema);
    this.assertRequestHandlerCapability(method);
    this._requestHandlers.set(method, (request, extra) => {
      const parsed = parseWithCompat(requestSchema, request);
      return Promise.resolve(handler(parsed, extra));
    });
  }
  /**
   * Removes the request handler for the given method.
   */
  removeRequestHandler(method) {
    this._requestHandlers.delete(method);
  }
  /**
   * Asserts that a request handler has not already been set for the given method, in preparation for a new one being automatically installed.
   */
  assertCanSetRequestHandler(method) {
    if (this._requestHandlers.has(method)) {
      throw new Error(`A request handler for ${method} already exists, which would be overridden`);
    }
  }
  /**
   * Registers a handler to invoke when this protocol object receives a notification with the given method.
   *
   * Note that this will replace any previous notification handler for the same method.
   */
  setNotificationHandler(notificationSchema, handler) {
    const method = getMethodLiteral(notificationSchema);
    this._notificationHandlers.set(method, (notification) => {
      const parsed = parseWithCompat(notificationSchema, notification);
      return Promise.resolve(handler(parsed));
    });
  }
  /**
   * Removes the notification handler for the given method.
   */
  removeNotificationHandler(method) {
    this._notificationHandlers.delete(method);
  }
  /**
   * Cleans up the progress handler associated with a task.
   * This should be called when a task reaches a terminal status.
   */
  _cleanupTaskProgressHandler(taskId) {
    const progressToken = this._taskProgressTokens.get(taskId);
    if (progressToken !== void 0) {
      this._progressHandlers.delete(progressToken);
      this._taskProgressTokens.delete(taskId);
    }
  }
  /**
   * Enqueues a task-related message for side-channel delivery via tasks/result.
   * @param taskId The task ID to associate the message with
   * @param message The message to enqueue
   * @param sessionId Optional session ID for binding the operation to a specific session
   * @throws Error if taskStore is not configured or if enqueue fails (e.g., queue overflow)
   *
   * Note: If enqueue fails, it's the TaskMessageQueue implementation's responsibility to handle
   * the error appropriately (e.g., by failing the task, logging, etc.). The Protocol layer
   * simply propagates the error.
   */
  async _enqueueTaskMessage(taskId, message, sessionId) {
    if (!this._taskStore || !this._taskMessageQueue) {
      throw new Error("Cannot enqueue task message: taskStore and taskMessageQueue are not configured");
    }
    const maxQueueSize = this._options?.maxTaskQueueSize;
    await this._taskMessageQueue.enqueue(taskId, message, sessionId ?? this._transport?.sessionId, maxQueueSize);
  }
  /**
   * Clears the message queue for a task and rejects any pending request resolvers.
   * @param taskId The task ID whose queue should be cleared
   * @param sessionId Optional session ID for binding the operation to a specific session
   */
  async _clearTaskQueue(taskId, sessionId) {
    if (this._taskMessageQueue) {
      const messages = await this._taskMessageQueue.dequeueAll(taskId, sessionId);
      for (const message of messages) {
        if (message.type === "request" && isJSONRPCRequest(message.message)) {
          const requestId = message.message.id;
          const resolver = this._requestResolvers.get(requestId);
          if (resolver) {
            resolver(new McpError(ErrorCode.InternalError, "Task cancelled or completed"));
            this._requestResolvers.delete(requestId);
          } else {
            this._onerror(new Error(`Resolver missing for request ${requestId} during task ${taskId} cleanup`));
          }
        }
      }
    }
  }
  /**
   * Waits for a task update (new messages or status change) with abort signal support.
   * Uses polling to check for updates at the task's configured poll interval.
   * @param taskId The task ID to wait for
   * @param signal Abort signal to cancel the wait
   * @param sessionId Session of the request that waits, passed to the task store
   * @returns Promise that resolves when an update occurs or rejects if aborted
   */
  async _waitForTaskUpdate(taskId, signal, sessionId) {
    let interval = this._options?.defaultTaskPollInterval ?? 1e3;
    try {
      const task = await this._taskStore?.getTask(taskId, sessionId);
      if (task?.pollInterval) {
        interval = task.pollInterval;
      }
    } catch {
    }
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new McpError(ErrorCode.InvalidRequest, "Request cancelled"));
        return;
      }
      const timeoutId = setTimeout(resolve, interval);
      signal.addEventListener("abort", () => {
        clearTimeout(timeoutId);
        reject(new McpError(ErrorCode.InvalidRequest, "Request cancelled"));
      }, { once: true });
    });
  }
  requestTaskStore(request, sessionId) {
    const taskStore = this._taskStore;
    if (!taskStore) {
      throw new Error("No task store configured");
    }
    return {
      createTask: async (taskParams) => {
        if (!request) {
          throw new Error("No request provided");
        }
        return await taskStore.createTask(taskParams, request.id, {
          method: request.method,
          params: request.params
        }, sessionId);
      },
      getTask: async (taskId) => {
        const task = await taskStore.getTask(taskId, sessionId);
        if (!task) {
          throw new McpError(ErrorCode.InvalidParams, "Failed to retrieve task: Task not found");
        }
        return task;
      },
      storeTaskResult: async (taskId, status, result) => {
        await taskStore.storeTaskResult(taskId, status, result, sessionId);
        const task = await taskStore.getTask(taskId, sessionId);
        if (task) {
          const notification = TaskStatusNotificationSchema.parse({
            method: "notifications/tasks/status",
            params: task
          });
          await this.notification(notification);
          if (isTerminal(task.status)) {
            this._cleanupTaskProgressHandler(taskId);
          }
        }
      },
      getTaskResult: (taskId) => {
        return taskStore.getTaskResult(taskId, sessionId);
      },
      updateTaskStatus: async (taskId, status, statusMessage) => {
        const task = await taskStore.getTask(taskId, sessionId);
        if (!task) {
          throw new McpError(ErrorCode.InvalidParams, `Task "${taskId}" not found - it may have been cleaned up`);
        }
        if (isTerminal(task.status)) {
          throw new McpError(ErrorCode.InvalidParams, `Cannot update task "${taskId}" from terminal status "${task.status}" to "${status}". Terminal states (completed, failed, cancelled) cannot transition to other states.`);
        }
        await taskStore.updateTaskStatus(taskId, status, statusMessage, sessionId);
        const updatedTask = await taskStore.getTask(taskId, sessionId);
        if (updatedTask) {
          const notification = TaskStatusNotificationSchema.parse({
            method: "notifications/tasks/status",
            params: updatedTask
          });
          await this.notification(notification);
          if (isTerminal(updatedTask.status)) {
            this._cleanupTaskProgressHandler(taskId);
          }
        }
      },
      listTasks: (cursor) => {
        return taskStore.listTasks(cursor, sessionId);
      }
    };
  }
};
function isPlainObject2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function mergeCapabilities(base, additional) {
  const result = { ...base };
  for (const key in additional) {
    const k = key;
    const addValue = additional[k];
    if (addValue === void 0)
      continue;
    const baseValue = result[k];
    if (isPlainObject2(baseValue) && isPlainObject2(addValue)) {
      result[k] = { ...baseValue, ...addValue };
    } else {
      result[k] = addValue;
    }
  }
  return result;
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/validation/ajv-provider.js
var import_ajv = __toESM(require_ajv(), 1);
var import_ajv_formats = __toESM(require_dist(), 1);
function createDefaultAjvInstance() {
  const ajv = new import_ajv.default({
    strict: false,
    validateFormats: true,
    validateSchema: false,
    allErrors: true
  });
  const addFormats = import_ajv_formats.default;
  addFormats(ajv);
  return ajv;
}
var AjvJsonSchemaValidator = class {
  /**
   * Create an AJV validator
   *
   * @param ajv - Optional pre-configured AJV instance. If not provided, a default instance will be created.
   *
   * @example
   * ```typescript
   * // Use default configuration (recommended for most cases)
   * import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
   * const validator = new AjvJsonSchemaValidator();
   *
   * // Or provide custom AJV instance for advanced configuration
   * import { Ajv } from 'ajv';
   * import addFormats from 'ajv-formats';
   *
   * const ajv = new Ajv({ validateFormats: true });
   * addFormats(ajv);
   * const validator = new AjvJsonSchemaValidator(ajv);
   * ```
   */
  constructor(ajv) {
    this._ajv = ajv ?? createDefaultAjvInstance();
  }
  /**
   * Create a validator for the given JSON Schema
   *
   * The validator is compiled once and can be reused multiple times.
   * If the schema has an $id, it will be cached by AJV automatically.
   *
   * @param schema - Standard JSON Schema object
   * @returns A validator function that validates input data
   */
  getValidator(schema) {
    const ajvValidator = "$id" in schema && typeof schema.$id === "string" ? this._ajv.getSchema(schema.$id) ?? this._ajv.compile(schema) : this._ajv.compile(schema);
    return (input) => {
      const valid = ajvValidator(input);
      if (valid) {
        return {
          valid: true,
          data: input,
          errorMessage: void 0
        };
      } else {
        return {
          valid: false,
          data: void 0,
          errorMessage: this._ajv.errorsText(ajvValidator.errors)
        };
      }
    };
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/experimental/tasks/server.js
var ExperimentalServerTasks = class {
  constructor(_server) {
    this._server = _server;
  }
  /**
   * Sends a request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * This method provides streaming access to request processing, allowing you to
   * observe intermediate task status updates for task-augmented requests.
   *
   * @param request - The request to send
   * @param resultSchema - Zod schema for validating the result
   * @param options - Optional request options (timeout, signal, task creation params, etc.)
   * @returns AsyncGenerator that yields ResponseMessage objects
   *
   * @experimental
   */
  requestStream(request, resultSchema, options) {
    return this._server.requestStream(request, resultSchema, options);
  }
  /**
   * Sends a sampling request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * For task-augmented requests, yields 'taskCreated' and 'taskStatus' messages
   * before the final result.
   *
   * @example
   * ```typescript
   * const stream = server.experimental.tasks.createMessageStream({
   *     messages: [{ role: 'user', content: { type: 'text', text: 'Hello' } }],
   *     maxTokens: 100
   * }, {
   *     onprogress: (progress) => {
   *         // Handle streaming tokens via progress notifications
   *         console.log('Progress:', progress.message);
   *     }
   * });
   *
   * for await (const message of stream) {
   *     switch (message.type) {
   *         case 'taskCreated':
   *             console.log('Task created:', message.task.taskId);
   *             break;
   *         case 'taskStatus':
   *             console.log('Task status:', message.task.status);
   *             break;
   *         case 'result':
   *             console.log('Final result:', message.result);
   *             break;
   *         case 'error':
   *             console.error('Error:', message.error);
   *             break;
   *     }
   * }
   * ```
   *
   * @param params - The sampling request parameters
   * @param options - Optional request options (timeout, signal, task creation params, onprogress, etc.)
   * @returns AsyncGenerator that yields ResponseMessage objects
   *
   * @experimental
   */
  createMessageStream(params, options) {
    const clientCapabilities = this._server.getClientCapabilities();
    if ((params.tools || params.toolChoice) && !clientCapabilities?.sampling?.tools) {
      throw new Error("Client does not support sampling tools capability.");
    }
    if (params.messages.length > 0) {
      const lastMessage = params.messages[params.messages.length - 1];
      const lastContent = Array.isArray(lastMessage.content) ? lastMessage.content : [lastMessage.content];
      const hasToolResults = lastContent.some((c) => c.type === "tool_result");
      const previousMessage = params.messages.length > 1 ? params.messages[params.messages.length - 2] : void 0;
      const previousContent = previousMessage ? Array.isArray(previousMessage.content) ? previousMessage.content : [previousMessage.content] : [];
      const hasPreviousToolUse = previousContent.some((c) => c.type === "tool_use");
      if (hasToolResults) {
        if (lastContent.some((c) => c.type !== "tool_result")) {
          throw new Error("The last message must contain only tool_result content if any is present");
        }
        if (!hasPreviousToolUse) {
          throw new Error("tool_result blocks are not matching any tool_use from the previous message");
        }
      }
      if (hasPreviousToolUse) {
        const toolUseIds = new Set(previousContent.filter((c) => c.type === "tool_use").map((c) => c.id));
        const toolResultIds = new Set(lastContent.filter((c) => c.type === "tool_result").map((c) => c.toolUseId));
        if (toolUseIds.size !== toolResultIds.size || ![...toolUseIds].every((id) => toolResultIds.has(id))) {
          throw new Error("ids of tool_result blocks and tool_use blocks from previous message do not match");
        }
      }
    }
    return this.requestStream({
      method: "sampling/createMessage",
      params
    }, CreateMessageResultSchema, options);
  }
  /**
   * Sends an elicitation request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * For task-augmented requests (especially URL-based elicitation), yields 'taskCreated'
   * and 'taskStatus' messages before the final result.
   *
   * @example
   * ```typescript
   * const stream = server.experimental.tasks.elicitInputStream({
   *     mode: 'url',
   *     message: 'Please authenticate',
   *     elicitationId: 'auth-123',
   *     url: 'https://example.com/auth'
   * }, {
   *     task: { ttl: 300000 } // Task-augmented for long-running auth flow
   * });
   *
   * for await (const message of stream) {
   *     switch (message.type) {
   *         case 'taskCreated':
   *             console.log('Task created:', message.task.taskId);
   *             break;
   *         case 'taskStatus':
   *             console.log('Task status:', message.task.status);
   *             break;
   *         case 'result':
   *             console.log('User action:', message.result.action);
   *             break;
   *         case 'error':
   *             console.error('Error:', message.error);
   *             break;
   *     }
   * }
   * ```
   *
   * @param params - The elicitation request parameters
   * @param options - Optional request options (timeout, signal, task creation params, etc.)
   * @returns AsyncGenerator that yields ResponseMessage objects
   *
   * @experimental
   */
  elicitInputStream(params, options) {
    const clientCapabilities = this._server.getClientCapabilities();
    const mode = params.mode ?? "form";
    switch (mode) {
      case "url": {
        if (!clientCapabilities?.elicitation?.url) {
          throw new Error("Client does not support url elicitation.");
        }
        break;
      }
      case "form": {
        if (!clientCapabilities?.elicitation?.form) {
          throw new Error("Client does not support form elicitation.");
        }
        break;
      }
    }
    const normalizedParams = mode === "form" && params.mode === void 0 ? { ...params, mode: "form" } : params;
    return this.requestStream({
      method: "elicitation/create",
      params: normalizedParams
    }, ElicitResultSchema, options);
  }
  /**
   * Gets the current status of a task.
   *
   * @param taskId - The task identifier
   * @param options - Optional request options
   * @returns The task status
   *
   * @experimental
   */
  async getTask(taskId, options) {
    return this._server.getTask({ taskId }, options);
  }
  /**
   * Retrieves the result of a completed task.
   *
   * @param taskId - The task identifier
   * @param resultSchema - Zod schema for validating the result
   * @param options - Optional request options
   * @returns The task result
   *
   * @experimental
   */
  async getTaskResult(taskId, resultSchema, options) {
    return this._server.getTaskResult({ taskId }, resultSchema, options);
  }
  /**
   * Lists tasks with optional pagination.
   *
   * @param cursor - Optional pagination cursor
   * @param options - Optional request options
   * @returns List of tasks with optional next cursor
   *
   * @experimental
   */
  async listTasks(cursor, options) {
    return this._server.listTasks(cursor ? { cursor } : void 0, options);
  }
  /**
   * Cancels a running task.
   *
   * @param taskId - The task identifier
   * @param options - Optional request options
   *
   * @experimental
   */
  async cancelTask(taskId, options) {
    return this._server.cancelTask({ taskId }, options);
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/experimental/tasks/helpers.js
function assertToolsCallTaskCapability(requests, method, entityName) {
  if (!requests) {
    throw new Error(`${entityName} does not support task creation (required for ${method})`);
  }
  switch (method) {
    case "tools/call":
      if (!requests.tools?.call) {
        throw new Error(`${entityName} does not support task creation for tools/call (required for ${method})`);
      }
      break;
    default:
      break;
  }
}
function assertClientRequestTaskCapability(requests, method, entityName) {
  if (!requests) {
    throw new Error(`${entityName} does not support task creation (required for ${method})`);
  }
  switch (method) {
    case "sampling/createMessage":
      if (!requests.sampling?.createMessage) {
        throw new Error(`${entityName} does not support task creation for sampling/createMessage (required for ${method})`);
      }
      break;
    case "elicitation/create":
      if (!requests.elicitation?.create) {
        throw new Error(`${entityName} does not support task creation for elicitation/create (required for ${method})`);
      }
      break;
    default:
      break;
  }
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js
var Server = class extends Protocol {
  /**
   * Initializes this server with the given name and version information.
   */
  constructor(_serverInfo, options) {
    super(options);
    this._serverInfo = _serverInfo;
    this._loggingLevels = /* @__PURE__ */ new Map();
    this.LOG_LEVEL_SEVERITY = new Map(LoggingLevelSchema.options.map((level, index) => [level, index]));
    this.isMessageIgnored = (level, sessionId) => {
      const currentLevel = this._loggingLevels.get(sessionId);
      return currentLevel ? this.LOG_LEVEL_SEVERITY.get(level) < this.LOG_LEVEL_SEVERITY.get(currentLevel) : false;
    };
    this._capabilities = options?.capabilities ?? {};
    this._instructions = options?.instructions;
    this._jsonSchemaValidator = options?.jsonSchemaValidator ?? new AjvJsonSchemaValidator();
    this.setRequestHandler(InitializeRequestSchema, (request) => this._oninitialize(request));
    this.setNotificationHandler(InitializedNotificationSchema, () => this.oninitialized?.());
    if (this._capabilities.logging) {
      this.setRequestHandler(SetLevelRequestSchema, async (request, extra) => {
        const transportSessionId = extra.sessionId || extra.requestInfo?.headers["mcp-session-id"] || void 0;
        const { level } = request.params;
        const parseResult = LoggingLevelSchema.safeParse(level);
        if (parseResult.success) {
          this._loggingLevels.set(transportSessionId, parseResult.data);
        }
        return {};
      });
    }
  }
  /**
   * Access experimental features.
   *
   * WARNING: These APIs are experimental and may change without notice.
   *
   * @experimental
   */
  get experimental() {
    if (!this._experimental) {
      this._experimental = {
        tasks: new ExperimentalServerTasks(this)
      };
    }
    return this._experimental;
  }
  /**
   * Registers new capabilities. This can only be called before connecting to a transport.
   *
   * The new capabilities will be merged with any existing capabilities previously given (e.g., at initialization).
   */
  registerCapabilities(capabilities) {
    if (this.transport) {
      throw new Error("Cannot register capabilities after connecting to transport");
    }
    this._capabilities = mergeCapabilities(this._capabilities, capabilities);
  }
  /**
   * Override request handler registration to enforce server-side validation for tools/call.
   */
  setRequestHandler(requestSchema, handler) {
    const shape = getObjectShape(requestSchema);
    const methodSchema = shape?.method;
    if (!methodSchema) {
      throw new Error("Schema is missing a method literal");
    }
    const methodValue = getLiteralValue(methodSchema);
    if (typeof methodValue !== "string") {
      throw new Error("Schema method literal must be a string");
    }
    const method = methodValue;
    if (method === "tools/call") {
      const wrappedHandler = async (request, extra) => {
        const validatedRequest = safeParse2(CallToolRequestSchema, request);
        if (!validatedRequest.success) {
          const errorMessage = validatedRequest.error instanceof Error ? validatedRequest.error.message : String(validatedRequest.error);
          throw new McpError(ErrorCode.InvalidParams, `Invalid tools/call request: ${errorMessage}`);
        }
        const { params } = validatedRequest.data;
        const result = await Promise.resolve(handler(request, extra));
        if (params.task) {
          const taskValidationResult = safeParse2(CreateTaskResultSchema, result);
          if (!taskValidationResult.success) {
            const errorMessage = taskValidationResult.error instanceof Error ? taskValidationResult.error.message : String(taskValidationResult.error);
            throw new McpError(ErrorCode.InvalidParams, `Invalid task creation result: ${errorMessage}`);
          }
          return taskValidationResult.data;
        }
        const validationResult = safeParse2(CallToolResultSchema, result);
        if (!validationResult.success) {
          const errorMessage = validationResult.error instanceof Error ? validationResult.error.message : String(validationResult.error);
          throw new McpError(ErrorCode.InvalidParams, `Invalid tools/call result: ${errorMessage}`);
        }
        return validationResult.data;
      };
      return super.setRequestHandler(requestSchema, wrappedHandler);
    }
    return super.setRequestHandler(requestSchema, handler);
  }
  assertCapabilityForMethod(method) {
    switch (method) {
      case "sampling/createMessage":
        if (!this._clientCapabilities?.sampling) {
          throw new Error(`Client does not support sampling (required for ${method})`);
        }
        break;
      case "elicitation/create":
        if (!this._clientCapabilities?.elicitation) {
          throw new Error(`Client does not support elicitation (required for ${method})`);
        }
        break;
      case "roots/list":
        if (!this._clientCapabilities?.roots) {
          throw new Error(`Client does not support listing roots (required for ${method})`);
        }
        break;
      case "ping":
        break;
    }
  }
  assertNotificationCapability(method) {
    switch (method) {
      case "notifications/message":
        if (!this._capabilities.logging) {
          throw new Error(`Server does not support logging (required for ${method})`);
        }
        break;
      case "notifications/resources/updated":
      case "notifications/resources/list_changed":
        if (!this._capabilities.resources) {
          throw new Error(`Server does not support notifying about resources (required for ${method})`);
        }
        break;
      case "notifications/tools/list_changed":
        if (!this._capabilities.tools) {
          throw new Error(`Server does not support notifying of tool list changes (required for ${method})`);
        }
        break;
      case "notifications/prompts/list_changed":
        if (!this._capabilities.prompts) {
          throw new Error(`Server does not support notifying of prompt list changes (required for ${method})`);
        }
        break;
      case "notifications/elicitation/complete":
        if (!this._clientCapabilities?.elicitation?.url) {
          throw new Error(`Client does not support URL elicitation (required for ${method})`);
        }
        break;
      case "notifications/cancelled":
        break;
      case "notifications/progress":
        break;
    }
  }
  assertRequestHandlerCapability(method) {
    if (!this._capabilities) {
      return;
    }
    switch (method) {
      case "completion/complete":
        if (!this._capabilities.completions) {
          throw new Error(`Server does not support completions (required for ${method})`);
        }
        break;
      case "logging/setLevel":
        if (!this._capabilities.logging) {
          throw new Error(`Server does not support logging (required for ${method})`);
        }
        break;
      case "prompts/get":
      case "prompts/list":
        if (!this._capabilities.prompts) {
          throw new Error(`Server does not support prompts (required for ${method})`);
        }
        break;
      case "resources/list":
      case "resources/templates/list":
      case "resources/read":
        if (!this._capabilities.resources) {
          throw new Error(`Server does not support resources (required for ${method})`);
        }
        break;
      case "tools/call":
      case "tools/list":
        if (!this._capabilities.tools) {
          throw new Error(`Server does not support tools (required for ${method})`);
        }
        break;
      case "tasks/get":
      case "tasks/list":
      case "tasks/result":
      case "tasks/cancel":
        if (!this._capabilities.tasks) {
          throw new Error(`Server does not support tasks capability (required for ${method})`);
        }
        break;
      case "ping":
      case "initialize":
        break;
    }
  }
  assertTaskCapability(method) {
    assertClientRequestTaskCapability(this._clientCapabilities?.tasks?.requests, method, "Client");
  }
  assertTaskHandlerCapability(method) {
    if (!this._capabilities) {
      return;
    }
    assertToolsCallTaskCapability(this._capabilities.tasks?.requests, method, "Server");
  }
  async _oninitialize(request) {
    const requestedVersion = request.params.protocolVersion;
    this._clientCapabilities = request.params.capabilities;
    this._clientVersion = request.params.clientInfo;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion) ? requestedVersion : LATEST_PROTOCOL_VERSION;
    return {
      protocolVersion,
      capabilities: this.getCapabilities(),
      serverInfo: this._serverInfo,
      ...this._instructions && { instructions: this._instructions }
    };
  }
  /**
   * After initialization has completed, this will be populated with the client's reported capabilities.
   */
  getClientCapabilities() {
    return this._clientCapabilities;
  }
  /**
   * After initialization has completed, this will be populated with information about the client's name and version.
   */
  getClientVersion() {
    return this._clientVersion;
  }
  getCapabilities() {
    return this._capabilities;
  }
  async ping() {
    return this.request({ method: "ping" }, EmptyResultSchema);
  }
  // Implementation
  async createMessage(params, options) {
    if (params.tools || params.toolChoice) {
      if (!this._clientCapabilities?.sampling?.tools) {
        throw new Error("Client does not support sampling tools capability.");
      }
    }
    if (params.messages.length > 0) {
      const lastMessage = params.messages[params.messages.length - 1];
      const lastContent = Array.isArray(lastMessage.content) ? lastMessage.content : [lastMessage.content];
      const hasToolResults = lastContent.some((c) => c.type === "tool_result");
      const previousMessage = params.messages.length > 1 ? params.messages[params.messages.length - 2] : void 0;
      const previousContent = previousMessage ? Array.isArray(previousMessage.content) ? previousMessage.content : [previousMessage.content] : [];
      const hasPreviousToolUse = previousContent.some((c) => c.type === "tool_use");
      if (hasToolResults) {
        if (lastContent.some((c) => c.type !== "tool_result")) {
          throw new Error("The last message must contain only tool_result content if any is present");
        }
        if (!hasPreviousToolUse) {
          throw new Error("tool_result blocks are not matching any tool_use from the previous message");
        }
      }
      if (hasPreviousToolUse) {
        const toolUseIds = new Set(previousContent.filter((c) => c.type === "tool_use").map((c) => c.id));
        const toolResultIds = new Set(lastContent.filter((c) => c.type === "tool_result").map((c) => c.toolUseId));
        if (toolUseIds.size !== toolResultIds.size || ![...toolUseIds].every((id) => toolResultIds.has(id))) {
          throw new Error("ids of tool_result blocks and tool_use blocks from previous message do not match");
        }
      }
    }
    if (params.tools) {
      return this.request({ method: "sampling/createMessage", params }, CreateMessageResultWithToolsSchema, options);
    }
    return this.request({ method: "sampling/createMessage", params }, CreateMessageResultSchema, options);
  }
  /**
   * Creates an elicitation request for the given parameters.
   * For backwards compatibility, `mode` may be omitted for form requests and will default to `'form'`.
   * @param params The parameters for the elicitation request.
   * @param options Optional request options.
   * @returns The result of the elicitation request.
   */
  async elicitInput(params, options) {
    const mode = params.mode ?? "form";
    switch (mode) {
      case "url": {
        if (!this._clientCapabilities?.elicitation?.url) {
          throw new Error("Client does not support url elicitation.");
        }
        const urlParams = params;
        return this.request({ method: "elicitation/create", params: urlParams }, ElicitResultSchema, options);
      }
      case "form": {
        if (!this._clientCapabilities?.elicitation?.form) {
          throw new Error("Client does not support form elicitation.");
        }
        const formParams = params.mode === "form" ? params : { ...params, mode: "form" };
        const result = await this.request({ method: "elicitation/create", params: formParams }, ElicitResultSchema, options);
        if (result.action === "accept" && result.content && formParams.requestedSchema) {
          try {
            const validator = this._jsonSchemaValidator.getValidator(formParams.requestedSchema);
            const validationResult = validator(result.content);
            if (!validationResult.valid) {
              throw new McpError(ErrorCode.InvalidParams, `Elicitation response content does not match requested schema: ${validationResult.errorMessage}`);
            }
          } catch (error2) {
            if (error2 instanceof McpError) {
              throw error2;
            }
            throw new McpError(ErrorCode.InternalError, `Error validating elicitation response: ${error2 instanceof Error ? error2.message : String(error2)}`);
          }
        }
        return result;
      }
    }
  }
  /**
   * Creates a reusable callback that, when invoked, will send a `notifications/elicitation/complete`
   * notification for the specified elicitation ID.
   *
   * @param elicitationId The ID of the elicitation to mark as complete.
   * @param options Optional notification options. Useful when the completion notification should be related to a prior request.
   * @returns A function that emits the completion notification when awaited.
   */
  createElicitationCompletionNotifier(elicitationId, options) {
    if (!this._clientCapabilities?.elicitation?.url) {
      throw new Error("Client does not support URL elicitation (required for notifications/elicitation/complete)");
    }
    return () => this.notification({
      method: "notifications/elicitation/complete",
      params: {
        elicitationId
      }
    }, options);
  }
  async listRoots(params, options) {
    return this.request({ method: "roots/list", params }, ListRootsResultSchema, options);
  }
  /**
   * Sends a logging message to the client, if connected.
   * Note: You only need to send the parameters object, not the entire JSON RPC message
   * @see LoggingMessageNotification
   * @param params
   * @param sessionId optional for stateless and backward compatibility
   */
  async sendLoggingMessage(params, sessionId) {
    if (this._capabilities.logging) {
      if (!this.isMessageIgnored(params.level, sessionId)) {
        return this.notification({ method: "notifications/message", params });
      }
    }
  }
  async sendResourceUpdated(params) {
    return this.notification({
      method: "notifications/resources/updated",
      params
    });
  }
  async sendResourceListChanged() {
    return this.notification({
      method: "notifications/resources/list_changed"
    });
  }
  async sendToolListChanged() {
    return this.notification({ method: "notifications/tools/list_changed" });
  }
  async sendPromptListChanged() {
    return this.notification({ method: "notifications/prompts/list_changed" });
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js
import process2 from "node:process";

// node_modules/@modelcontextprotocol/sdk/dist/esm/shared/stdio.js
var STDIO_DEFAULT_MAX_BUFFER_SIZE = 10 * 1024 * 1024;
var ReadBuffer = class {
  constructor(options) {
    this._maxBufferSize = options?.maxBufferSize ?? STDIO_DEFAULT_MAX_BUFFER_SIZE;
  }
  append(chunk) {
    const newSize = (this._buffer?.length ?? 0) + chunk.length;
    if (newSize > this._maxBufferSize) {
      this.clear();
      throw new Error(`ReadBuffer exceeded maximum size of ${this._maxBufferSize} bytes`);
    }
    this._buffer = this._buffer ? Buffer.concat([this._buffer, chunk]) : chunk;
  }
  readMessage() {
    if (!this._buffer) {
      return null;
    }
    const index = this._buffer.indexOf("\n");
    if (index === -1) {
      return null;
    }
    const line = this._buffer.toString("utf8", 0, index).replace(/\r$/, "");
    this._buffer = this._buffer.subarray(index + 1);
    return deserializeMessage(line);
  }
  clear() {
    this._buffer = void 0;
  }
};
function deserializeMessage(line) {
  return JSONRPCMessageSchema.parse(JSON.parse(line));
}
function serializeMessage(message) {
  return JSON.stringify(message) + "\n";
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js
var StdioServerTransport = class {
  constructor(_stdin = process2.stdin, _stdout = process2.stdout, options) {
    this._stdin = _stdin;
    this._stdout = _stdout;
    this._started = false;
    this._ondata = (chunk) => {
      try {
        this._readBuffer.append(chunk);
        this.processReadBuffer();
      } catch (error2) {
        this.onerror?.(error2);
        this.close().catch(() => {
        });
      }
    };
    this._onerror = (error2) => {
      this.onerror?.(error2);
    };
    this._readBuffer = new ReadBuffer({ maxBufferSize: options?.maxBufferSize });
  }
  /**
   * Starts listening for messages on stdin.
   */
  async start() {
    if (this._started) {
      throw new Error("StdioServerTransport already started! If using Server class, note that connect() calls start() automatically.");
    }
    this._started = true;
    this._stdin.on("data", this._ondata);
    this._stdin.on("error", this._onerror);
  }
  processReadBuffer() {
    while (true) {
      try {
        const message = this._readBuffer.readMessage();
        if (message === null) {
          break;
        }
        this.onmessage?.(message);
      } catch (error2) {
        this.onerror?.(error2);
      }
    }
  }
  async close() {
    this._stdin.off("data", this._ondata);
    this._stdin.off("error", this._onerror);
    const remainingDataListeners = this._stdin.listenerCount("data");
    if (remainingDataListeners === 0) {
      this._stdin.pause();
    }
    this._readBuffer.clear();
    this.onclose?.();
  }
  send(message) {
    return new Promise((resolve) => {
      const json = serializeMessage(message);
      if (this._stdout.write(json)) {
        resolve();
      } else {
        this._stdout.once("drain", resolve);
      }
    });
  }
};

// src/server/workspace.ts
import { execFile } from "node:child_process";
import fs from "node:fs";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
function decodeFileUri(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("file://")) {
    try {
      return fileURLToPath(trimmed);
    } catch {
      return null;
    }
  }
  return path.isAbsolute(trimmed) ? trimmed : null;
}
function extractContextFromMeta(meta) {
  if (!meta || typeof meta !== "object") {
    return { metaWorkspacePaths: [] };
  }
  const paths = [];
  for (const key of ["cwd", "workspacePath", "workspaceRoot", "projectRoot", "workspaceUri"]) {
    const val = meta[key];
    if (typeof val === "string") {
      const decoded = decodeFileUri(val);
      if (decoded) paths.push(decoded);
    }
  }
  for (const key of ["workspacePaths", "workspaceUris"]) {
    const val = meta[key];
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === "string") {
          const decoded = decodeFileUri(item);
          if (decoded) paths.push(decoded);
        }
      }
    }
  }
  function readId(...keys) {
    for (const key of keys) {
      const value = meta?.[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return {
    metaWorkspacePaths: paths,
    conversationId: readId("antigravity.google/conversation_id", "conversationId", "conversation_id"),
    projectId: readId("antigravity.google/project_id", "projectId", "project_id")
  };
}
function projectFolders(projectId) {
  if (projectId === "outside-of-project") return [];
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) return void 0;
  const file = path.join(os.homedir(), ".gemini", "config", "projects", projectId + ".json");
  try {
    const project = JSON.parse(fs.readFileSync(file, "utf8"));
    if (project.id !== projectId) return void 0;
    if (project.sidecar) return [];
    const folders = [];
    for (const resource of project.projectResources?.resources ?? []) {
      const uri = resource.gitFolder?.folderUri ?? resource.localFolder?.folderUri;
      const folder = typeof uri === "string" && decodeFileUri(uri);
      if (folder) folders.push(folder);
    }
    return folders;
  } catch {
    return void 0;
  }
}
async function conversationWorkspace(conversationId) {
  const dir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (!dir || !path.isAbsolute(dir) || !/^[a-zA-Z0-9_-]+$/.test(conversationId)) return;
  const file = path.join(dir, "conversation_summaries.db");
  if (!fs.existsSync(file)) return;
  const sql = "SELECT workspace_uris, project_id FROM conversation_summaries WHERE conversation_id = ";
  try {
    let row;
    const sqlite = await import("node:sqlite").catch(() => null);
    if (sqlite) {
      const db = new sqlite.DatabaseSync(file, { readOnly: true });
      try {
        row = db.prepare(sql + "?").get(conversationId);
      } finally {
        db.close();
      }
    } else {
      const { stdout } = await promisify(execFile)("sqlite3", [
        "-init",
        "/dev/null",
        "-readonly",
        "-json",
        file,
        sql + "'" + conversationId + "'"
      ], { timeout: 500, maxBuffer: 64 * 1024 });
      row = JSON.parse(stdout)[0];
    }
    if (!row) return;
    const uris = JSON.parse(row.workspace_uris || "[]");
    if (!Array.isArray(uris)) return;
    const folders = uris.filter((uri) => typeof uri === "string").map(decodeFileUri).filter((folder) => !!folder);
    return { folders, projectId: row.project_id?.trim() };
  } catch {
    return void 0;
  }
}
function lastViewedConversationId() {
  const base = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (!base || !path.isAbsolute(base)) return;
  const dir = path.join(base, "annotations");
  try {
    const files = fs.readdirSync(dir).filter((name) => /^[a-f0-9-]{36}\.pbtxt$/i.test(name)).map((name) => ({ name, mtime: fs.statSync(path.join(dir, name)).mtimeMs })).sort((a, b) => b.mtime - a.mtime);
    let best;
    for (const { name, mtime } of files.slice(0, 12)) {
      if (best && mtime < best.time - 1e3) break;
      const file = path.join(dir, name);
      if (!fs.lstatSync(file).isFile()) continue;
      const text = fs.readFileSync(file, "utf8");
      const view = /\blast_user_view_time\s*:\s*\{([^}]*)\}/.exec(text)?.[1];
      if (!view) continue;
      const seconds = Number(/\bseconds\s*:\s*(\d+)/.exec(view)?.[1]);
      const nanos = Number(/\bnanos\s*:\s*(\d+)/.exec(view)?.[1] ?? 0);
      const time3 = seconds * 1e3 + nanos / 1e6;
      if (time3 > (best?.time ?? 0) && time3 <= Date.now() + 6e4) {
        best = { id: path.basename(name, ".pbtxt"), time: time3 };
      }
    }
    return best?.id;
  } catch {
    return void 0;
  }
}

// src/shared/store.ts
import crypto from "node:crypto";
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";
var MAX_RECENT_REPOS = 12;
var REPO_LOCK_TIMEOUT_MS = 4e3;
var REPO_LOCK_STALE_MS = 1e4;
var inProcessRepoLocks = /* @__PURE__ */ new Map();
function normalizeRelPath(relPath) {
  return relPath.replace(/\\/g, "/").replace(/^\.\//, "");
}
function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function resolveDataDir(explicitDataDir) {
  if (explicitDataDir && explicitDataDir.trim()) {
    return path2.resolve(explicitDataDir.trim());
  }
  if (process.env.AGY_GIT_DATA_DIR && process.env.AGY_GIT_DATA_DIR.trim()) {
    return path2.resolve(process.env.AGY_GIT_DATA_DIR.trim());
  }
  if (process.env.PLUGIN_DATA && process.env.PLUGIN_DATA.trim()) {
    return path2.resolve(process.env.PLUGIN_DATA.trim());
  }
  return path2.join(os2.homedir(), ".gemini", "config", "plugins", "agy-git", ".data");
}
function repoHash(repoRoot) {
  return crypto.createHash("sha1").update(path2.resolve(repoRoot)).digest("hex").slice(0, 16);
}
function readJsonSafe(filePath, fallback) {
  try {
    if (!fs2.existsSync(filePath)) return fallback;
    const raw = fs2.readFileSync(filePath, "utf8");
    if (!raw.trim()) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function writeJsonAtomic(filePath, data, mode) {
  const dir = path2.dirname(filePath);
  fs2.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs2.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode, flag: "wx" });
  fs2.renameSync(tmpPath, filePath);
}
var PluginStore = class {
  dataDir;
  constructor(dataDir) {
    this.dataDir = resolveDataDir(dataDir);
  }
  runtimePath() {
    return path2.join(this.dataDir, "runtime.json");
  }
  prefsPath() {
    return path2.join(this.dataDir, "state.json");
  }
  updatePath() {
    return path2.join(this.dataDir, "update.json");
  }
  repoDir(repoRoot) {
    return path2.join(this.dataDir, "repos", repoHash(repoRoot));
  }
  sessionsPath(repoRoot) {
    return path2.join(this.repoDir(repoRoot), "sessions.json");
  }
  snapshotPath(repoRoot) {
    return path2.join(this.repoDir(repoRoot), "snapshot.json");
  }
  draftPath(repoRoot) {
    return path2.join(this.repoDir(repoRoot), "draft.json");
  }
  lockPath(repoRoot) {
    return path2.join(this.repoDir(repoRoot), ".lock");
  }
  /**
   * Serialize read-modify-write operations on a repository's session/snapshot
   * files both within the current process and across concurrent hook processes.
   * Fails open after timeout so a crashed process never blocks the agent loop.
   */
  async withRepoLock(repoRoot, fn) {
    const lockFile = this.lockPath(repoRoot);
    const prev = inProcessRepoLocks.get(lockFile) ?? Promise.resolve();
    let releaseInProcess;
    const current = new Promise((resolve) => {
      releaseInProcess = resolve;
    });
    const tail = prev.then(() => current);
    inProcessRepoLocks.set(lockFile, tail);
    await prev;
    let acquired = false;
    let fd = null;
    try {
      fs2.mkdirSync(path2.dirname(lockFile), { recursive: true });
      const deadline = Date.now() + REPO_LOCK_TIMEOUT_MS;
      while (Date.now() < deadline) {
        try {
          fd = fs2.openSync(lockFile, "wx", 384);
          fs2.writeFileSync(fd, `${process.pid}:${Date.now()}
`);
          acquired = true;
          break;
        } catch (err) {
          const code = err?.code;
          if (code !== "EEXIST") break;
          try {
            const stat = fs2.statSync(lockFile);
            if (Date.now() - stat.mtimeMs > REPO_LOCK_STALE_MS) {
              fs2.rmSync(lockFile, { force: true });
              continue;
            }
          } catch {
            continue;
          }
          await sleepMs(12 + Math.floor(Math.random() * 18));
        }
      }
      return await fn();
    } finally {
      if (fd !== null) {
        try {
          fs2.closeSync(fd);
        } catch {
        }
      }
      if (acquired) {
        try {
          fs2.rmSync(lockFile, { force: true });
        } catch {
        }
      }
      releaseInProcess();
      if (inProcessRepoLocks.get(lockFile) === tail) {
        inProcessRepoLocks.delete(lockFile);
      }
    }
  }
  getRuntime() {
    return readJsonSafe(this.runtimePath(), {
      recentRepos: [],
      updatedAt: (/* @__PURE__ */ new Date(0)).toISOString()
    });
  }
  updateRuntime(patch) {
    const current = this.getRuntime();
    const recentRepos = [...current.recentRepos ?? []];
    const projectRepoMap = { ...current.projectRepoMap ?? {} };
    const conversationRepoMap = { ...current.conversationRepoMap ?? {} };
    let resolvedRepo;
    const observedNothing = patch.activeRepoRoot === null;
    if (typeof patch.activeRepoRoot === "string" && patch.activeRepoRoot) {
      resolvedRepo = path2.resolve(patch.activeRepoRoot);
      const filtered = recentRepos.filter((r) => r !== resolvedRepo);
      filtered.unshift(resolvedRepo);
      current.recentRepos = filtered.slice(0, MAX_RECENT_REPOS);
      current.activeRepoRoot = resolvedRepo;
    } else if (observedNothing) {
      delete current.activeRepoRoot;
    }
    if (resolvedRepo || observedNothing) {
      const convForRepo = patch.activeRepoConvId ?? patch.conversationIdForRepo;
      if (convForRepo) current.activeRepoConvId = convForRepo;
      else delete current.activeRepoConvId;
    }
    if (typeof patch.activeWorkspacePath === "string" && patch.activeWorkspacePath) {
      current.activeWorkspacePath = path2.resolve(patch.activeWorkspacePath);
    } else if (patch.activeWorkspacePath === null) {
      delete current.activeWorkspacePath;
    }
    if (resolvedRepo || observedNothing) {
      current.activeRepoSeenAt = patch.activeRepoSeenAt ?? (/* @__PURE__ */ new Date()).toISOString();
    }
    if (patch.activeConversationId) {
      current.activeConversationId = patch.activeConversationId;
    }
    if (patch.projectId && patch.projectId !== "outside-of-project") {
      current.activeProjectId = patch.projectId;
      if (resolvedRepo) {
        projectRepoMap[patch.projectId] = resolvedRepo;
      }
    }
    const convKey = patch.conversationIdForRepo || patch.activeConversationId;
    if (convKey && resolvedRepo) {
      conversationRepoMap[convKey] = resolvedRepo;
    } else if (convKey && observedNothing) {
      delete conversationRepoMap[convKey];
    }
    const trimMap = (m) => {
      const entries = Object.entries(m);
      if (entries.length <= 60) return m;
      return Object.fromEntries(entries.slice(entries.length - 60));
    };
    current.projectRepoMap = trimMap(projectRepoMap);
    current.conversationRepoMap = trimMap(conversationRepoMap);
    current.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    writeJsonAtomic(this.runtimePath(), current);
    return current;
  }
  readSettings() {
    return readJsonSafe(this.prefsPath(), {
      includeSessionTrailer: true
    });
  }
  getPrefs() {
    const { openaiApiKey, ...prefs } = this.readSettings();
    return { ...prefs, hasOpenaiKey: Boolean(openaiApiKey) };
  }
  getOpenaiKey(baseUrl) {
    const saved = this.readSettings();
    return saved.openaiBaseUrl === baseUrl ? saved.openaiApiKey : void 0;
  }
  updatePrefs(patch, apiKey) {
    const saved = this.readSettings();
    const next = { ...saved, ...patch };
    delete next.hasOpenaiKey;
    if (apiKey !== void 0 || next.openaiBaseUrl !== saved.openaiBaseUrl) {
      next.openaiApiKey = apiKey?.trim() || void 0;
    }
    writeJsonAtomic(this.prefsPath(), next, 384);
    return this.getPrefs();
  }
  getUpdateInfo() {
    return readJsonSafe(this.updatePath(), null);
  }
  saveUpdateInfo(info) {
    writeJsonAtomic(this.updatePath(), info);
  }
  getSessions(repoRoot) {
    return readJsonSafe(this.sessionsPath(repoRoot), {});
  }
  upsertSessionMeta(repoRoot, conversationId, meta) {
    const all = this.getSessions(repoRoot);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existing = all[conversationId] ?? {
      conversationId,
      createdAt: now,
      updatedAt: now,
      files: {}
    };
    if (meta.title) existing.title = meta.title;
    if (meta.transcriptPath) existing.transcriptPath = meta.transcriptPath;
    if (meta.firstUserInput && !existing.firstUserInput) {
      existing.firstUserInput = meta.firstUserInput;
    }
    if (meta.lastUserInput) {
      if (!existing.firstUserInput) existing.firstUserInput = meta.lastUserInput;
      existing.lastUserInput = meta.lastUserInput;
    }
    existing.updatedAt = now;
    all[conversationId] = existing;
    writeJsonAtomic(this.sessionsPath(repoRoot), all);
    return existing;
  }
  recordSessionFiles(repoRoot, conversationId, relFiles, meta = {}) {
    const all = this.getSessions(repoRoot);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const record2 = all[conversationId] ?? {
      conversationId,
      createdAt: now,
      updatedAt: now,
      files: {}
    };
    if (meta.title) record2.title = meta.title;
    if (meta.transcriptPath) record2.transcriptPath = meta.transcriptPath;
    if (meta.lastUserInput) {
      if (!record2.firstUserInput) record2.firstUserInput = meta.lastUserInput;
      record2.lastUserInput = meta.lastUserInput;
    }
    for (const relPath of relFiles) {
      const normalized = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
      if (!normalized) continue;
      const prev = record2.files[normalized];
      const tools = new Set(prev?.tools ?? []);
      if (meta.toolName) tools.add(meta.toolName);
      record2.files[normalized] = {
        firstTouchedAt: prev?.firstTouchedAt ?? now,
        lastTouchedAt: now,
        touchCount: (prev?.touchCount ?? 0) + 1,
        tools: Array.from(tools)
      };
    }
    record2.updatedAt = now;
    all[conversationId] = record2;
    writeJsonAtomic(this.sessionsPath(repoRoot), all);
    return record2;
  }
  reassignFilesToSession(repoRoot, relFiles, targetSessionId) {
    const all = this.getSessions(repoRoot);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const normalizedSet = new Set(relFiles.map((f) => f.replace(/\\/g, "/").replace(/^\.\//, "")));
    for (const session of Object.values(all)) {
      for (const file of normalizedSet) {
        if (targetSessionId === null || session.conversationId !== targetSessionId) {
          delete session.files[file];
        }
      }
    }
    if (targetSessionId) {
      const target = all[targetSessionId] ?? {
        conversationId: targetSessionId,
        createdAt: now,
        updatedAt: now,
        files: {}
      };
      for (const file of normalizedSet) {
        const prev = target.files[file];
        const tools = new Set(prev?.tools ?? []);
        tools.add("manual");
        target.files[file] = {
          firstTouchedAt: prev?.firstTouchedAt ?? now,
          lastTouchedAt: now,
          touchCount: (prev?.touchCount ?? 0) + 1,
          tools: Array.from(tools)
        };
      }
      target.updatedAt = now;
      all[targetSessionId] = target;
    }
    writeJsonAtomic(this.sessionsPath(repoRoot), all);
  }
  /**
   * Remove tracked file ownership after files are committed or discarded.
   * When `conversationId` is given, only that session's claim is removed
   * (preserving other sessions' uncommitted line edits in a shared file).
   */
  removeSessionFiles(repoRoot, relFiles, conversationId) {
    if (relFiles.length === 0) return false;
    const all = this.getSessions(repoRoot);
    const targets = new Set(relFiles.map(normalizeRelPath).filter(Boolean));
    if (targets.size === 0) return false;
    let changed = false;
    for (const [convId, session] of Object.entries(all)) {
      if (conversationId && convId !== conversationId) continue;
      for (const file of targets) {
        if (Object.prototype.hasOwnProperty.call(session.files, file)) {
          delete session.files[file];
          changed = true;
        }
      }
    }
    if (changed) {
      writeJsonAtomic(this.sessionsPath(repoRoot), all);
    }
    return changed;
  }
  /**
   * Remove stale file ownership for paths that are currently clean in `git status`.
   * Prevents already-committed files from falsely appearing as shared when a
   * later session edits or deletes them.
   */
  pruneCleanSessionFiles(repoRoot, dirtyPaths) {
    const all = this.getSessions(repoRoot);
    let changed = false;
    for (const session of Object.values(all)) {
      for (const file of Object.keys(session.files)) {
        if (!dirtyPaths.has(file)) {
          delete session.files[file];
          changed = true;
        }
      }
    }
    if (changed) {
      writeJsonAtomic(this.sessionsPath(repoRoot), all);
    }
    return changed;
  }
  getSnapshot(repoRoot) {
    return readJsonSafe(this.snapshotPath(repoRoot), {
      updatedAt: (/* @__PURE__ */ new Date(0)).toISOString(),
      files: {}
    });
  }
  saveSnapshot(repoRoot, snapshot) {
    writeJsonAtomic(this.snapshotPath(repoRoot), snapshot, 384);
  }
  // Conversation and panel tools can run in different server processes.
  // Keep pending replies separate from the user's saved draft. Only the
  // requesting panel may promote a reply after checking its job and scope.
  replyPath(repoRoot, requestId) {
    const id = crypto.createHash("sha256").update(requestId).digest("hex");
    return path2.join(this.repoDir(repoRoot), "draft-replies", id + ".json");
  }
  saveDraftReply(repoRoot, draft) {
    if (!draft.requestId) throw new Error("\u7F3A\u5C11\u8BF7\u6C42\u7F16\u53F7");
    const file = this.replyPath(repoRoot, draft.requestId);
    const dir = path2.dirname(file);
    writeJsonAtomic(file, draft);
    for (const name of fs2.readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      const candidate = path2.join(dir, name);
      const stat = fs2.statSync(candidate, { throwIfNoEntry: false });
      if (stat && Date.now() - stat.mtimeMs > 3e5) fs2.rmSync(candidate, { force: true });
    }
  }
  getDraftReply(repoRoot, requestId) {
    const file = this.replyPath(repoRoot, requestId);
    const reply = readJsonSafe(file, null);
    return reply?.requestId === requestId ? reply : null;
  }
  getDraft(repoRoot) {
    return readJsonSafe(this.draftPath(repoRoot), null);
  }
  saveDraft(repoRoot, draft) {
    if (!draft) {
      const p = this.draftPath(repoRoot);
      if (fs2.existsSync(p)) fs2.rmSync(p, { force: true });
      return;
    }
    writeJsonAtomic(this.draftPath(repoRoot), draft);
  }
  /**
   * Cross-reference live git status files with tracked session records.
   * Clean files are omitted from display groups; shared files are marked with `sharedWith`.
   */
  async buildSessionGroups(repoRoot, liveFiles, activeConversationId, resolveTitle) {
    const sessions = this.getSessions(repoRoot);
    const liveByPath = new Map(liveFiles.map((f) => [f.path, f]));
    const fileToSessions = /* @__PURE__ */ new Map();
    for (const [convId, record2] of Object.entries(sessions)) {
      for (const filePath of Object.keys(record2.files)) {
        if (!liveByPath.has(filePath)) continue;
        const list = fileToSessions.get(filePath) ?? [];
        list.push(convId);
        fileToSessions.set(filePath, list);
      }
    }
    const groups = [];
    const assignedPaths = /* @__PURE__ */ new Set();
    for (const [convId, record2] of Object.entries(sessions)) {
      const matchingEntries = [];
      for (const [filePath, touch] of Object.entries(record2.files)) {
        const live = liveByPath.get(filePath);
        if (!live) continue;
        assignedPaths.add(filePath);
        const owners = fileToSessions.get(filePath) ?? [];
        matchingEntries.push({
          ...live,
          sharedWith: owners.filter((id) => id !== convId),
          tools: touch.tools,
          lastTouchedAt: touch.lastTouchedAt
        });
      }
      if (matchingEntries.length === 0) continue;
      matchingEntries.sort((a, b) => a.path.localeCompare(b.path));
      let resolvedTitle = record2.title;
      if (!resolvedTitle && resolveTitle) {
        try {
          resolvedTitle = await resolveTitle(convId, record2);
          if (resolvedTitle) {
            record2.title = resolvedTitle;
            sessions[convId] = record2;
            writeJsonAtomic(this.sessionsPath(repoRoot), sessions);
          }
        } catch {
        }
      }
      const fallbackTitle = resolvedTitle || record2.firstUserInput?.slice(0, 48) || record2.lastUserInput?.slice(0, 48) || `\u4F1A\u8BDD ${convId.slice(0, 8)}`;
      groups.push({
        conversationId: convId,
        title: fallbackTitle,
        subtitle: record2.lastUserInput && record2.lastUserInput !== fallbackTitle ? record2.lastUserInput : void 0,
        isCurrent: Boolean(activeConversationId && convId === activeConversationId),
        isUnassigned: false,
        updatedAt: record2.updatedAt,
        files: matchingEntries
      });
    }
    groups.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    const unassignedFiles = liveFiles.filter((f) => !assignedPaths.has(f.path)).map((f) => ({
      ...f,
      sharedWith: [],
      tools: []
    })).sort((a, b) => a.path.localeCompare(b.path));
    if (unassignedFiles.length > 0) {
      groups.push({
        conversationId: "unassigned",
        title: "\u672A\u5F52\u5C5E / \u624B\u52A8\u6539\u52A8",
        subtitle: "\u7531\u7F16\u8F91\u5668\u624B\u52A8\u4FEE\u6539\u6216\u63D2\u4EF6\u542F\u7528\u524D\u4EA7\u751F\u7684\u53D8\u66F4",
        isCurrent: false,
        isUnassigned: true,
        updatedAt: (/* @__PURE__ */ new Date(0)).toISOString(),
        files: unassignedFiles
      });
    }
    return groups;
  }
};

// src/server/updater.ts
import crypto2 from "node:crypto";
import { execFile as execFile2 } from "node:child_process";
import fs3 from "node:fs";
import os3 from "node:os";
import path3 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { promisify as promisify2 } from "node:util";

// src/shared/types.ts
var COMMIT_RULE_SOURCES = ["global", "project", "history", "default"];
var GENERATION_MODES = ["auto", "session", "cli", "openai"];
var UI_LOCALES = ["zh", "en"];
function isAutoUpdateEnabled(prefs) {
  return prefs.autoUpdate !== false;
}
function getCommitRuleSource(prefs) {
  return prefs.commitRuleSource ?? (prefs.customCommitRules?.trim() ? "global" : "project");
}
var DEFAULT_COMMIT_RULES_TEXT = "\u4F7F\u7528 Conventional Commits\u3002\u9996\u884C\u683C\u5F0F\u4E3A type(scope): subject\u3002";

// src/server/updater.ts
var execFileAsync = promisify2(execFile2);
var DEFAULT_REPO_SLUG = "lfzl000/agy-git";
var DEFAULT_API_BASE = "https://api.github.com";
var UPDATE_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1e3;
var FETCH_TIMEOUT_MS = 12e3;
var DOWNLOAD_TIMEOUT_MS = 12e4;
var GIT_TIMEOUT_MS = 3e4;
var BUILD_TIMEOUT_MS = 18e4;
var MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;
var MAX_RELEASE_NOTES_CHARS = 600;
var RUNTIME_ENTRIES = [
  "plugin.json",
  "mcp_config.json",
  "hooks.json",
  "README.md",
  "README.zh-CN.md",
  "LICENSE",
  "assets",
  "bin",
  "dist",
  "rules",
  "skills",
  "sidecars"
];
var REQUIRED_BUILD_ARTIFACTS = [
  "dist/server.mjs",
  "dist/hook.mjs",
  "dist/app.html",
  "dist/overview.mjs"
];
var inFlightApplies = /* @__PURE__ */ new Map();
function resolvePluginRoot(overrideRoot) {
  const raw = overrideRoot?.trim() || process.env.AGY_GIT_PLUGIN_ROOT?.trim() || path3.resolve(path3.dirname(fileURLToPath2(import.meta.url)), "..");
  try {
    return fs3.realpathSync(raw);
  } catch {
    return path3.resolve(raw);
  }
}
function normalizeVersion(raw) {
  return raw.trim().replace(/^[vV]/, "");
}
function parseSemver(raw) {
  const cleaned = normalizeVersion(raw).split("+")[0] ?? "";
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(cleaned);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : []
  };
}
function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i += 1) {
    const ia = pa.prerelease[i];
    const ib = pb.prerelease[i];
    if (ia === void 0) return -1;
    if (ib === void 0) return 1;
    const na = /^\d+$/.test(ia) ? Number(ia) : null;
    const nb = /^\d+$/.test(ib) ? Number(ib) : null;
    if (na !== null && nb !== null) {
      if (na !== nb) return na > nb ? 1 : -1;
    } else if (na !== null) {
      return -1;
    } else if (nb !== null) {
      return 1;
    } else if (ia !== ib) {
      return ia > ib ? 1 : -1;
    }
  }
  return 0;
}
function parseGitHubSlug(remoteUrl) {
  if (!remoteUrl) return null;
  const trimmed = remoteUrl.trim();
  const match = /github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(trimmed);
  return match?.[1] ?? null;
}
function readJsonFile(filePath) {
  try {
    if (!fs3.existsSync(filePath)) return null;
    return JSON.parse(fs3.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}
function readLocalVersion(pluginRoot) {
  const pluginJson = readJsonFile(path3.join(pluginRoot, "plugin.json"));
  if (pluginJson?.version?.trim()) return normalizeVersion(pluginJson.version);
  const pkgJson = readJsonFile(path3.join(pluginRoot, "package.json"));
  if (pkgJson?.version?.trim()) return normalizeVersion(pkgJson.version);
  return "0.3.0";
}
function fileSha256(filePath) {
  try {
    if (!fs3.existsSync(filePath)) return null;
    return crypto2.createHash("sha256").update(fs3.readFileSync(filePath)).digest("hex");
  } catch {
    return null;
  }
}
function sanitizeReleaseNotes(raw) {
  if (!raw) return void 0;
  const cleaned = raw.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return void 0;
  if (cleaned.length <= MAX_RELEASE_NOTES_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_RELEASE_NOTES_CHARS - 1).trimEnd()}\u2026`;
}
async function runGit(cwd, args, timeoutMs = GIT_TIMEOUT_MS) {
  const { stdout } = await execFileAsync(
    "git",
    ["-c", "core.quotepath=false", ...args],
    {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, LC_ALL: "C", GIT_TERMINAL_PROMPT: "0" }
    }
  );
  return stdout.trim();
}
async function runGitOptional(cwd, args, timeoutMs = GIT_TIMEOUT_MS) {
  try {
    return await runGit(cwd, args, timeoutMs);
  } catch {
    return null;
  }
}
async function resolveDefaultBranch(repoRoot) {
  const symref = await runGitOptional(repoRoot, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]);
  if (symref && symref.startsWith("origin/")) {
    return symref.slice("origin/".length);
  }
  if (await runGitOptional(repoRoot, ["rev-parse", "--verify", "refs/remotes/origin/main"])) {
    return "main";
  }
  if (await runGitOptional(repoRoot, ["rev-parse", "--verify", "refs/remotes/origin/master"])) {
    return "master";
  }
  const current = await runGitOptional(repoRoot, ["symbolic-ref", "--short", "HEAD"]);
  return current || "main";
}
async function inspectLocalInstall(options = {}) {
  const pluginRoot = resolvePluginRoot(options.pluginRoot);
  const version2 = readLocalVersion(pluginRoot);
  const envSlug = process.env.AGY_GIT_UPDATE_REPO?.trim();
  let isGitRepo = false;
  if (fs3.existsSync(path3.join(pluginRoot, ".git"))) {
    const toplevel = await runGitOptional(pluginRoot, ["rev-parse", "--show-toplevel"]);
    if (toplevel) {
      try {
        isGitRepo = fs3.realpathSync(toplevel) === pluginRoot;
      } catch {
        isGitRepo = path3.resolve(toplevel) === pluginRoot;
      }
    }
  }
  if (isGitRepo) {
    const [commitFull2, branch, statusOut, remoteUrl, defaultBranch] = await Promise.all([
      runGitOptional(pluginRoot, ["rev-parse", "HEAD"]),
      runGitOptional(pluginRoot, ["symbolic-ref", "--short", "HEAD"]),
      runGitOptional(pluginRoot, ["status", "--porcelain"]),
      runGitOptional(pluginRoot, ["remote", "get-url", "origin"]),
      resolveDefaultBranch(pluginRoot)
    ]);
    return {
      pluginRoot,
      installMode: "git",
      version: version2,
      commitFull: commitFull2 ?? void 0,
      commitShort: commitFull2 ? commitFull2.slice(0, 7) : void 0,
      branch: branch ?? void 0,
      defaultBranch,
      dirty: Boolean(statusOut && statusOut.length > 0),
      detached: !branch,
      repoSlug: options.repoSlug?.trim() || envSlug || parseGitHubSlug(remoteUrl ?? void 0) || DEFAULT_REPO_SLUG
    };
  }
  const meta = readJsonFile(path3.join(pluginRoot, ".install-meta.json"));
  const commitFull = meta?.commit?.trim() || void 0;
  return {
    pluginRoot,
    installMode: "copy",
    version: version2,
    commitFull,
    commitShort: commitFull ? commitFull.slice(0, 7) : void 0,
    repoSlug: options.repoSlug?.trim() || envSlug || DEFAULT_REPO_SLUG
  };
}
function getApiBase(options) {
  return (options.apiBase?.trim() || process.env.AGY_GIT_UPDATE_API_BASE?.trim() || DEFAULT_API_BASE).replace(/\/+$/, "");
}
function buildApiHeaders(version2) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": `agy-git/${version2}`
  };
  const token = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}
function isAllowedDownloadUrl(rawUrl, apiBase) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol === "https:") return true;
  if (parsed.protocol === "http:") {
    try {
      const base = new URL(apiBase);
      const isLocal = base.hostname === "127.0.0.1" || base.hostname === "localhost";
      return isLocal && parsed.origin === base.origin;
    } catch {
      return false;
    }
  }
  return false;
}
async function fetchJson(url, version2, fetchImpl, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: buildApiHeaders(version2),
      signal: controller.signal
    });
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) {
      return { status: res.status, data: null, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { status: res.status, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { status: 0, data: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}
function evaluateGitSafety(local, aheadCount) {
  if (local.dirty) return { canAutoUpdate: false, skipReason: "dirty_worktree" };
  if (local.detached) return { canAutoUpdate: false, skipReason: "detached_head" };
  if (local.defaultBranch && local.branch && local.branch !== local.defaultBranch) {
    return { canAutoUpdate: false, skipReason: "non_default_branch" };
  }
  if (aheadCount > 0) return { canAutoUpdate: false, skipReason: "diverged" };
  return { canAutoUpdate: true };
}
function pickReleaseDownloadUrl(release) {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const prebuilt = assets.find(
    (asset) => typeof asset.name === "string" && typeof asset.browser_download_url === "string" && /\.(tar\.gz|tgz)$/i.test(asset.name)
  );
  return prebuilt?.browser_download_url || release.tarball_url || void 0;
}
async function inspectGitRemoteBranch(local, nowIso) {
  await runGit(local.pluginRoot, ["fetch", "--quiet", "origin"], GIT_TIMEOUT_MS);
  const defaultBranch = await resolveDefaultBranch(local.pluginRoot);
  const targetRef = `origin/${defaultBranch}`;
  const verified = await runGitOptional(local.pluginRoot, ["rev-parse", "--verify", targetRef]);
  if (!verified) {
    throw new Error(`\u8FDC\u7AEF\u5206\u652F ${targetRef} \u4E0D\u5B58\u5728`);
  }
  const countsRaw = await runGit(local.pluginRoot, ["rev-list", "--left-right", "--count", `HEAD...${targetRef}`]);
  const [aheadStr = "0", behindStr = "0"] = countsRaw.split(/\s+/);
  const ahead = Number.parseInt(aheadStr, 10) || 0;
  const behind = Number.parseInt(behindStr, 10) || 0;
  const [remoteFullSha, remoteSubject, remoteDate, remotePluginRaw] = await Promise.all([
    runGit(local.pluginRoot, ["rev-parse", targetRef]),
    runGitOptional(local.pluginRoot, ["log", "-1", "--format=%s", targetRef]),
    runGitOptional(local.pluginRoot, ["log", "-1", "--format=%cI", targetRef]),
    runGitOptional(local.pluginRoot, ["show", `${targetRef}:plugin.json`])
  ]);
  let remoteVersion = local.version;
  if (remotePluginRaw) {
    try {
      const parsed = JSON.parse(remotePluginRaw);
      if (parsed.version?.trim()) remoteVersion = normalizeVersion(parsed.version);
    } catch {
    }
  }
  const remoteShortSha = remoteFullSha.slice(0, 7);
  const localWithDefault = { ...local, defaultBranch };
  if (behind > 0) {
    const safety = evaluateGitSafety(localWithDefault, ahead);
    return {
      targetBranch: defaultBranch,
      remoteCommitFull: remoteFullSha,
      info: {
        status: "available",
        installMode: "git",
        source: "branch",
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion: remoteVersion,
        latestCommit: remoteShortSha,
        behindCount: behind,
        releaseNotes: sanitizeReleaseNotes(remoteSubject ?? void 0),
        publishedAt: remoteDate ?? void 0,
        releaseUrl: local.commitShort && local.repoSlug ? `https://github.com/${local.repoSlug}/compare/${local.commitShort}...${remoteShortSha}` : void 0,
        checkedAt: nowIso,
        canAutoUpdate: safety.canAutoUpdate,
        ...safety.skipReason ? { skipReason: safety.skipReason } : {}
      }
    };
  }
  return {
    targetBranch: defaultBranch,
    remoteCommitFull: remoteFullSha,
    info: {
      status: "up-to-date",
      installMode: "git",
      source: "branch",
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: remoteVersion,
      latestCommit: remoteShortSha,
      behindCount: 0,
      checkedAt: nowIso,
      canAutoUpdate: false
    }
  };
}
async function inspectCopyRemoteBranch(local, apiBase, fetchImpl, nowIso) {
  let defaultBranch = "main";
  let commitRes = await fetchJson(
    `${apiBase}/repos/${local.repoSlug}/commits/${defaultBranch}`,
    local.version,
    fetchImpl
  );
  if (commitRes.status === 404) {
    const repoMeta = await fetchJson(
      `${apiBase}/repos/${local.repoSlug}`,
      local.version,
      fetchImpl
    );
    if (repoMeta.data?.default_branch) {
      defaultBranch = repoMeta.data.default_branch;
      commitRes = await fetchJson(
        `${apiBase}/repos/${local.repoSlug}/commits/${defaultBranch}`,
        local.version,
        fetchImpl
      );
    }
  }
  if (!commitRes.data?.sha) {
    throw new Error(commitRes.error || "\u65E0\u6CD5\u8BFB\u53D6\u8FDC\u7AEF\u5206\u652F\u63D0\u4EA4\u4FE1\u606F");
  }
  const remoteFullSha = commitRes.data.sha.trim();
  const remoteShortSha = remoteFullSha.slice(0, 7);
  const remoteSubject = commitRes.data.commit?.message?.split("\n")[0]?.trim();
  const remoteDate = commitRes.data.commit?.committer?.date || commitRes.data.commit?.author?.date;
  let remoteVersion = local.version;
  const manifestRes = await fetchJson(
    `${apiBase}/repos/${local.repoSlug}/contents/plugin.json?ref=${encodeURIComponent(defaultBranch)}`,
    local.version,
    fetchImpl
  );
  if (manifestRes.data?.content && manifestRes.data.encoding === "base64") {
    try {
      const decoded = Buffer.from(manifestRes.data.content.replace(/\s+/g, ""), "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed.version?.trim()) remoteVersion = normalizeVersion(parsed.version);
    } catch {
    }
  }
  const versionNewer = compareSemver(remoteVersion, local.version) > 0;
  const commitChanged = Boolean(local.commitFull && local.commitFull !== remoteFullSha);
  const hasUpdate = versionNewer || commitChanged;
  const downloadUrl = `${apiBase}/repos/${local.repoSlug}/tarball/${encodeURIComponent(defaultBranch)}`;
  if (hasUpdate) {
    return {
      targetBranch: defaultBranch,
      remoteCommitFull: remoteFullSha,
      downloadUrl,
      info: {
        status: "available",
        installMode: "copy",
        source: "branch",
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion: remoteVersion,
        latestCommit: remoteShortSha,
        releaseNotes: sanitizeReleaseNotes(remoteSubject),
        publishedAt: remoteDate,
        releaseUrl: commitRes.data.html_url,
        checkedAt: nowIso,
        canAutoUpdate: isAllowedDownloadUrl(downloadUrl, apiBase)
      }
    };
  }
  return {
    targetBranch: defaultBranch,
    remoteCommitFull: remoteFullSha,
    info: {
      status: "up-to-date",
      installMode: "copy",
      source: "branch",
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: remoteVersion,
      latestCommit: remoteShortSha,
      checkedAt: nowIso,
      canAutoUpdate: false
    }
  };
}
async function resolveUpdateTarget(local, options, nowIso) {
  const apiBase = getApiBase(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const releaseRes = await fetchJson(
    `${apiBase}/repos/${local.repoSlug}/releases/latest`,
    local.version,
    fetchImpl
  );
  if (releaseRes.status === 200 && releaseRes.data?.tag_name && !releaseRes.data.draft && !releaseRes.data.prerelease) {
    const latestVersion = normalizeVersion(releaseRes.data.tag_name);
    const cmp = compareSemver(latestVersion, local.version);
    if (cmp > 0) {
      if (local.installMode === "git") {
        await runGitOptional(local.pluginRoot, ["fetch", "--tags", "--quiet", "origin"], GIT_TIMEOUT_MS);
        const defaultBranch = await resolveDefaultBranch(local.pluginRoot);
        const countsRaw = await runGitOptional(local.pluginRoot, [
          "rev-list",
          "--left-right",
          "--count",
          `HEAD...origin/${defaultBranch}`
        ]);
        const ahead = Number.parseInt(countsRaw?.split(/\s+/)[0] ?? "0", 10) || 0;
        const safety = evaluateGitSafety({ ...local, defaultBranch }, ahead);
        return {
          targetTag: releaseRes.data.tag_name,
          targetBranch: defaultBranch,
          info: {
            status: "available",
            installMode: "git",
            source: "release",
            currentVersion: local.version,
            currentCommit: local.commitShort,
            latestVersion,
            releaseUrl: releaseRes.data.html_url,
            releaseNotes: sanitizeReleaseNotes(releaseRes.data.body || releaseRes.data.name),
            publishedAt: releaseRes.data.published_at,
            checkedAt: nowIso,
            canAutoUpdate: safety.canAutoUpdate,
            ...safety.skipReason ? { skipReason: safety.skipReason } : {}
          }
        };
      }
      const downloadUrl = pickReleaseDownloadUrl(releaseRes.data);
      const allowed = Boolean(downloadUrl && isAllowedDownloadUrl(downloadUrl, apiBase));
      return {
        targetTag: releaseRes.data.tag_name,
        downloadUrl: allowed ? downloadUrl : void 0,
        info: {
          status: "available",
          installMode: "copy",
          source: "release",
          currentVersion: local.version,
          currentCommit: local.commitShort,
          latestVersion,
          releaseUrl: releaseRes.data.html_url,
          releaseNotes: sanitizeReleaseNotes(releaseRes.data.body || releaseRes.data.name),
          publishedAt: releaseRes.data.published_at,
          checkedAt: nowIso,
          canAutoUpdate: allowed,
          ...allowed ? {} : { skipReason: "no_download_source" }
        }
      };
    }
    return {
      info: {
        status: "up-to-date",
        installMode: local.installMode,
        source: "release",
        currentVersion: local.version,
        currentCommit: local.commitShort,
        latestVersion,
        releaseUrl: releaseRes.data.html_url,
        publishedAt: releaseRes.data.published_at,
        checkedAt: nowIso,
        canAutoUpdate: false
      }
    };
  }
  if (releaseRes.status === 404 || local.installMode === "git") {
    try {
      if (local.installMode === "git") {
        return await inspectGitRemoteBranch(local, nowIso);
      }
      return await inspectCopyRemoteBranch(local, apiBase, fetchImpl, nowIso);
    } catch (branchErr) {
      const msg = branchErr instanceof Error ? branchErr.message : String(branchErr);
      throw new Error(releaseRes.error && releaseRes.status !== 404 ? `${releaseRes.error}; ${msg}` : msg);
    }
  }
  throw new Error(releaseRes.error || "\u65E0\u6CD5\u8FDE\u63A5 GitHub \u68C0\u67E5\u66F4\u65B0");
}
function hasAllBuildArtifacts(rootDir) {
  return REQUIRED_BUILD_ARTIFACTS.every((rel) => fs3.existsSync(path3.join(rootDir, rel)));
}
async function defaultBuildRunner(cwd, needsInstall) {
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  if (needsInstall || !fs3.existsSync(path3.join(cwd, "node_modules"))) {
    await execFileAsync(npmCmd, ["install", "--no-audit", "--no-fund"], {
      cwd,
      timeout: BUILD_TIMEOUT_MS,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  await execFileAsync(npmCmd, ["run", "build"], {
    cwd,
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: 10 * 1024 * 1024
  });
}
async function downloadTarball(url, destPath, version2, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: buildApiHeaders(version2),
      redirect: "follow",
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`\u4E0B\u8F7D\u66F4\u65B0\u5305\u5931\u8D25\uFF08HTTP ${res.status}\uFF09`);
    }
    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > MAX_DOWNLOAD_BYTES) {
      throw new Error("\u66F4\u65B0\u5305\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u9650\u5236");
    }
    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error("\u4E0B\u8F7D\u7684\u66F4\u65B0\u5305\u4E3A\u7A7A");
    }
    if (arrayBuffer.byteLength > MAX_DOWNLOAD_BYTES) {
      throw new Error("\u66F4\u65B0\u5305\u4F53\u79EF\u8D85\u51FA\u5B89\u5168\u9650\u5236");
    }
    fs3.writeFileSync(destPath, Buffer.from(arrayBuffer));
  } finally {
    clearTimeout(timer);
  }
}
function findExtractedRoot(extractDir) {
  const realExtract = fs3.realpathSync(extractDir);
  if (fs3.existsSync(path3.join(realExtract, "plugin.json"))) {
    return realExtract;
  }
  const entries = fs3.readdirSync(realExtract, { withFileTypes: true }).filter((e) => !e.name.startsWith("."));
  if (entries.length === 1 && entries[0]?.isDirectory()) {
    const candidate = fs3.realpathSync(path3.join(realExtract, entries[0].name));
    if (candidate.startsWith(`${realExtract}${path3.sep}`) && fs3.existsSync(path3.join(candidate, "plugin.json"))) {
      return candidate;
    }
  }
  throw new Error("\u66F4\u65B0\u5305\u7ED3\u6784\u65E0\u6548\uFF1A\u672A\u627E\u5230 plugin.json");
}
function validateTarEntries(listing) {
  for (const rawLine of listing.split(/\r?\n/)) {
    const entry = rawLine.trim();
    if (!entry) continue;
    const normalized = entry.replace(/\\/g, "/");
    if (normalized.startsWith("/") || normalized.split("/").includes("..")) {
      throw new Error(`\u66F4\u65B0\u5305\u5305\u542B\u4E0D\u5B89\u5168\u8DEF\u5F84\uFF1A${entry}`);
    }
  }
}
function copyRuntimeEntriesPreservingData(sourceRoot, targetRoot) {
  fs3.mkdirSync(targetRoot, { recursive: true });
  for (const entry of RUNTIME_ENTRIES) {
    const src = path3.join(sourceRoot, entry);
    const dst = path3.join(targetRoot, entry);
    if (!fs3.existsSync(src)) continue;
    fs3.rmSync(dst, { recursive: true, force: true });
    fs3.cpSync(src, dst, { recursive: true });
  }
  for (const binName of ["agy-git-server", "agy-git-hook"]) {
    const binPath = path3.join(targetRoot, "bin", binName);
    if (fs3.existsSync(binPath)) {
      fs3.chmodSync(binPath, 493);
    }
  }
}
function preserveRestartIfPending(next, cached2) {
  if (cached2?.restartRequired && next.status === "up-to-date") {
    return {
      ...next,
      status: "updated",
      restartRequired: true,
      updatedAt: cached2.updatedAt
    };
  }
  return next;
}
async function getCachedUpdateInfo(store, options = {}) {
  const local = await inspectLocalInstall(options);
  const cached2 = store.getUpdateInfo();
  if (!cached2) {
    return {
      status: "idle",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort
    };
  }
  return {
    ...cached2,
    installMode: local.installMode,
    currentVersion: local.version,
    currentCommit: local.commitShort ?? cached2.currentCommit
  };
}
async function reconcileRestartFlag(store, serverStartedAtMs, options = {}) {
  const cached2 = store.getUpdateInfo();
  if (!cached2?.restartRequired) return;
  const updatedMs = cached2.updatedAt ? Date.parse(cached2.updatedAt) : Number.NaN;
  if (!Number.isNaN(updatedMs) && serverStartedAtMs >= updatedMs) {
    const local = await inspectLocalInstall(options);
    store.saveUpdateInfo({
      ...cached2,
      status: "up-to-date",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort ?? cached2.currentCommit,
      restartRequired: false
    });
  }
}
async function checkForUpdates(store, opts = {}, options = {}) {
  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const cooldownMs = options.cooldownMs ?? UPDATE_CHECK_COOLDOWN_MS;
  const local = await inspectLocalInstall(options);
  const cached2 = store.getUpdateInfo();
  if (!opts.force && cached2?.checkedAt && cached2.status !== "error") {
    const lastChecked = Date.parse(cached2.checkedAt);
    if (!Number.isNaN(lastChecked) && nowMs - lastChecked >= 0 && nowMs - lastChecked < cooldownMs) {
      const synced = {
        ...cached2,
        installMode: local.installMode,
        currentVersion: local.version,
        currentCommit: local.commitShort ?? cached2.currentCommit
      };
      if (opts.autoApply && synced.status === "available" && synced.canAutoUpdate && isAutoUpdateEnabled(store.getPrefs())) {
        return applyUpdate(store, options);
      }
      return synced;
    }
  }
  try {
    const resolved = await resolveUpdateTarget(local, options, nowIso);
    const info = preserveRestartIfPending(resolved.info, cached2);
    store.saveUpdateInfo(info);
    if (opts.autoApply && info.status === "available" && info.canAutoUpdate && isAutoUpdateEnabled(store.getPrefs())) {
      return applyUpdate(store, options);
    }
    return info;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo = {
      status: "error",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      checkedAt: nowIso,
      restartRequired: cached2?.restartRequired,
      updatedAt: cached2?.updatedAt,
      message
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
}
async function performUpdate(store, options) {
  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const local = await inspectLocalInstall(options);
  const cached2 = store.getUpdateInfo();
  const apiBase = getApiBase(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const buildRunner = options.buildRunner ?? defaultBuildRunner;
  let resolved;
  try {
    resolved = await resolveUpdateTarget(local, options, nowIso);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo = {
      status: "error",
      installMode: local.installMode,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      checkedAt: nowIso,
      restartRequired: cached2?.restartRequired,
      updatedAt: cached2?.updatedAt,
      message
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
  if (resolved.info.status !== "available") {
    const synced = preserveRestartIfPending(resolved.info, cached2);
    store.saveUpdateInfo(synced);
    return synced;
  }
  if (!resolved.info.canAutoUpdate) {
    store.saveUpdateInfo(resolved.info);
    return resolved.info;
  }
  try {
    if (local.installMode === "git") {
      const statusOut = await runGit(local.pluginRoot, ["status", "--porcelain"]);
      if (statusOut.length > 0) {
        const skipped = {
          ...resolved.info,
          canAutoUpdate: false,
          skipReason: "dirty_worktree"
        };
        store.saveUpdateInfo(skipped);
        return skipped;
      }
      const lockPath = path3.join(local.pluginRoot, "package-lock.json");
      const prevLockHash = fileSha256(lockPath);
      const targetBranch = resolved.targetBranch || local.defaultBranch || "main";
      await runGit(local.pluginRoot, ["pull", "--ff-only", "origin", targetBranch], DOWNLOAD_TIMEOUT_MS);
      if (resolved.targetTag && resolved.info.latestVersion) {
        const currentVerAfterPull = readLocalVersion(local.pluginRoot);
        if (compareSemver(currentVerAfterPull, resolved.info.latestVersion) < 0) {
          await runGitOptional(local.pluginRoot, ["merge", "--ff-only", `refs/tags/${resolved.targetTag}`]);
        }
      }
      const nextLockHash = fileSha256(lockPath);
      const needsInstall = prevLockHash !== nextLockHash || !fs3.existsSync(path3.join(local.pluginRoot, "node_modules"));
      await buildRunner(local.pluginRoot, needsInstall);
      if (!hasAllBuildArtifacts(local.pluginRoot)) {
        throw new Error("\u6784\u5EFA\u5B8C\u6210\u4F46\u7F3A\u5C11\u6838\u5FC3\u4EA7\u7269\uFF08dist/server.mjs \u7B49\uFF09");
      }
      const afterLocal = await inspectLocalInstall(options);
      const updated = {
        status: "updated",
        installMode: "git",
        source: resolved.info.source,
        currentVersion: afterLocal.version,
        currentCommit: afterLocal.commitShort,
        latestVersion: afterLocal.version,
        latestCommit: afterLocal.commitShort,
        releaseUrl: resolved.info.releaseUrl,
        releaseNotes: resolved.info.releaseNotes,
        publishedAt: resolved.info.publishedAt,
        checkedAt: nowIso,
        updatedAt: nowIso,
        restartRequired: true,
        canAutoUpdate: false
      };
      store.saveUpdateInfo(updated);
      return updated;
    }
    const downloadUrl = resolved.downloadUrl;
    if (!downloadUrl || !isAllowedDownloadUrl(downloadUrl, apiBase)) {
      const skipped = {
        ...resolved.info,
        canAutoUpdate: false,
        skipReason: "no_download_source"
      };
      store.saveUpdateInfo(skipped);
      return skipped;
    }
    const tempDir = fs3.mkdtempSync(path3.join(os3.tmpdir(), "agy-git-update-"));
    try {
      const archivePath = path3.join(tempDir, "update.tar.gz");
      const extractDir = path3.join(tempDir, "extract");
      fs3.mkdirSync(extractDir, { recursive: true });
      await downloadTarball(downloadUrl, archivePath, local.version, fetchImpl);
      const { stdout: listing } = await execFileAsync("tar", ["-tzf", archivePath], {
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: 4 * 1024 * 1024
      });
      validateTarEntries(listing);
      await execFileAsync("tar", ["-xzf", archivePath, "-C", extractDir], {
        timeout: GIT_TIMEOUT_MS
      });
      const extractedRoot = findExtractedRoot(extractDir);
      if (!hasAllBuildArtifacts(extractedRoot)) {
        await buildRunner(extractedRoot, true);
        if (!hasAllBuildArtifacts(extractedRoot)) {
          throw new Error("\u6E90\u7801\u66F4\u65B0\u5305\u6784\u5EFA\u5B8C\u6210\u4F46\u7F3A\u5C11\u6838\u5FC3\u4EA7\u7269");
        }
      }
      copyRuntimeEntriesPreservingData(extractedRoot, local.pluginRoot);
      const newVersion = readLocalVersion(local.pluginRoot);
      const newCommitFull = resolved.remoteCommitFull;
      const meta = {
        version: newVersion,
        ...newCommitFull ? { commit: newCommitFull } : {},
        updatedAt: nowIso,
        installMode: "copy",
        source: resolved.info.source
      };
      fs3.writeFileSync(path3.join(local.pluginRoot, ".install-meta.json"), JSON.stringify(meta, null, 2));
      const newCommitShort = newCommitFull ? newCommitFull.slice(0, 7) : resolved.info.latestCommit;
      const updated = {
        status: "updated",
        installMode: "copy",
        source: resolved.info.source,
        currentVersion: newVersion,
        currentCommit: newCommitShort,
        latestVersion: newVersion,
        latestCommit: newCommitShort,
        releaseUrl: resolved.info.releaseUrl,
        releaseNotes: resolved.info.releaseNotes,
        publishedAt: resolved.info.publishedAt,
        checkedAt: nowIso,
        updatedAt: nowIso,
        restartRequired: true,
        canAutoUpdate: false
      };
      store.saveUpdateInfo(updated);
      return updated;
    } finally {
      fs3.rmSync(tempDir, { recursive: true, force: true });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errInfo = {
      status: "error",
      installMode: local.installMode,
      source: resolved.info.source,
      currentVersion: local.version,
      currentCommit: local.commitShort,
      latestVersion: resolved.info.latestVersion,
      latestCommit: resolved.info.latestCommit,
      releaseUrl: resolved.info.releaseUrl,
      checkedAt: nowIso,
      restartRequired: cached2?.restartRequired,
      updatedAt: cached2?.updatedAt,
      message
    };
    store.saveUpdateInfo(errInfo);
    return errInfo;
  }
}
async function applyUpdate(store, options = {}) {
  const key = resolvePluginRoot(options.pluginRoot);
  const existing = inFlightApplies.get(key);
  if (existing) return existing;
  const task = performUpdate(store, options).finally(() => {
    inFlightApplies.delete(key);
  });
  inFlightApplies.set(key, task);
  return task;
}

// src/server/tools.ts
import fs7 from "node:fs";
import path7 from "node:path";

// src/shared/git.ts
import { spawn } from "node:child_process";
import fs4 from "node:fs";
import path4 from "node:path";
var GIT_MAX_BUFFER = 16 * 1024 * 1024;
var DEFAULT_DIFF_MAX_BYTES = 120 * 1024;
var GIT_LOCAL_TIMEOUT_MS = 6e4;
var GIT_NETWORK_TIMEOUT_MS = 5 * 6e4;
var CONFLICT_CODES = /* @__PURE__ */ new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);
function toPosixRelPath(relPath) {
  return relPath.replace(/\\/g, "/").replace(/^\.\//, "");
}
function resolveExistingRealpath(targetPath) {
  let current = targetPath;
  const tail = [];
  for (; ; ) {
    if (fs4.existsSync(current)) {
      const realCurrent = fs4.realpathSync(current);
      return tail.length > 0 ? path4.join(realCurrent, ...tail.reverse()) : realCurrent;
    }
    const parent = path4.dirname(current);
    if (parent === current) return null;
    tail.push(path4.basename(current));
    current = parent;
  }
}
function assertPathInsideRepo(repoRoot, targetPath) {
  const realRoot = fs4.realpathSync(repoRoot);
  let candidate = path4.isAbsolute(targetPath) ? path4.resolve(targetPath) : path4.resolve(realRoot, targetPath);
  let normalizedRel = path4.relative(realRoot, candidate);
  if (!normalizedRel || normalizedRel === "." || normalizedRel.startsWith("..") || path4.isAbsolute(normalizedRel)) {
    const resolvedCandidate = resolveExistingRealpath(candidate);
    if (resolvedCandidate) {
      const resolvedRel = path4.relative(realRoot, resolvedCandidate);
      if (resolvedRel && resolvedRel !== "." && !resolvedRel.startsWith("..") && !path4.isAbsolute(resolvedRel)) {
        candidate = resolvedCandidate;
        normalizedRel = resolvedRel;
      }
    }
  }
  if (!normalizedRel || normalizedRel === "." || normalizedRel.startsWith("..") || path4.isAbsolute(normalizedRel)) {
    throw new Error(`\u8DEF\u5F84\u8D8A\u754C\uFF1A${targetPath} \u4E0D\u5728\u4ED3\u5E93 ${repoRoot} \u5185`);
  }
  const parts = toPosixRelPath(normalizedRel).split("/");
  if (parts[0] === ".git") {
    throw new Error(`\u4E0D\u5141\u8BB8\u76F4\u63A5\u64CD\u4F5C .git \u5185\u90E8\u8DEF\u5F84\uFF1A${targetPath}`);
  }
  if (fs4.existsSync(candidate)) {
    const realCandidate = fs4.realpathSync(candidate);
    const realRel = path4.relative(realRoot, realCandidate);
    if (realRel.startsWith("..") || path4.isAbsolute(realRel)) {
      throw new Error(`\u7B26\u53F7\u94FE\u63A5\u8D8A\u754C\uFF1A${targetPath} \u6307\u5411\u4ED3\u5E93\u5916\u90E8`);
    }
  } else {
    const parent = path4.dirname(candidate);
    if (fs4.existsSync(parent)) {
      const realParent = fs4.realpathSync(parent);
      const parentRel = path4.relative(realRoot, realParent);
      if (parentRel.startsWith("..") || path4.isAbsolute(parentRel)) {
        throw new Error(`\u7236\u76EE\u5F55\u7B26\u53F7\u94FE\u63A5\u8D8A\u754C\uFF1A${targetPath}`);
      }
    }
  }
  return {
    absPath: candidate,
    relPath: toPosixRelPath(normalizedRel)
  };
}
async function runGit2(cwd, args, opts = {}) {
  const fullArgs = ["-c", "core.quotepath=false", ...args];
  const maxBuffer = opts.maxBuffer ?? GIT_MAX_BUFFER;
  const timeoutMs = opts.timeoutMs ?? GIT_LOCAL_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const child = spawn("git", fullArgs, {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        ...process.env,
        ...opts.indexFile && { GIT_INDEX_FILE: opts.indexFile, GIT_LITERAL_PATHSPECS: "1" },
        GIT_TERMINAL_PROMPT: "0",
        LC_ALL: "C"
      }
    });
    const stdoutChunks = [];
    const stderrChunks = [];
    let totalBytes = 0;
    let settled = false;
    let timer = null;
    const fail = (message) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      reject(new Error(`git ${args[0] ?? ""} \u5931\u8D25: ${message}`));
    };
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve(result);
    };
    timer = setTimeout(() => {
      child.kill("SIGKILL");
      fail(`\u8D85\u65F6\uFF08${Math.round(timeoutMs / 1e3)} \u79D2\uFF09`);
    }, timeoutMs);
    if (typeof timer.unref === "function") timer.unref();
    child.stdout.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBuffer) {
        child.kill("SIGKILL");
        fail(`\u8F93\u51FA\u8D85\u8FC7\u6700\u5927\u7F13\u51B2 (${maxBuffer} bytes)`);
        return;
      }
      stdoutChunks.push(chunk);
    });
    child.stderr.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBuffer) {
        child.kill("SIGKILL");
        fail(`\u8F93\u51FA\u8D85\u8FC7\u6700\u5927\u7F13\u51B2 (${maxBuffer} bytes)`);
        return;
      }
      stderrChunks.push(chunk);
    });
    child.on("error", (err) => {
      fail(err.message || "Failed to spawn git");
    });
    child.on("close", (code) => {
      if (settled) return;
      const stdout = Buffer.concat(stdoutChunks).toString("utf8");
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      if (code === 0) {
        finish({ stdout, stderr });
      } else {
        const detail = (stderr || stdout || `exit code ${code}`).trim();
        reject(new Error(`git ${args[0] ?? ""} \u5931\u8D25: ${detail}`));
      }
    });
    if (opts.input !== void 0) {
      child.stdin.end(opts.input, "utf8");
    } else {
      child.stdin.end();
    }
  });
}
async function findRepoRoot(inputPath) {
  if (!inputPath || !inputPath.trim()) return null;
  let dir = path4.resolve(inputPath.trim());
  try {
    if (fs4.existsSync(dir) && fs4.statSync(dir).isFile()) {
      dir = path4.dirname(dir);
    }
  } catch {
    return null;
  }
  while (!fs4.existsSync(dir)) {
    const parent = path4.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  try {
    const { stdout } = await runGit2(dir, ["rev-parse", "--show-toplevel"]);
    const root = stdout.trim();
    return root ? fs4.realpathSync(root) : null;
  } catch {
    return null;
  }
}
async function hasHeadCommit(repoRoot) {
  try {
    await runGit2(repoRoot, ["rev-parse", "--verify", "HEAD"]);
    return true;
  } catch {
    return false;
  }
}
function parseBranchHeader(headerLine) {
  const body = headerLine.startsWith("## ") ? headerLine.slice(3) : headerLine;
  if (body.startsWith("No commits yet on ")) {
    return {
      branch: body.slice("No commits yet on ".length).trim() || "main",
      ahead: 0,
      behind: 0,
      isInitialCommit: true,
      isDetached: false
    };
  }
  if (body.startsWith("Initial commit on ")) {
    return {
      branch: body.slice("Initial commit on ".length).trim() || "main",
      ahead: 0,
      behind: 0,
      isInitialCommit: true,
      isDetached: false
    };
  }
  if (body.startsWith("HEAD (no branch)")) {
    return {
      branch: "HEAD (detached)",
      ahead: 0,
      behind: 0,
      isInitialCommit: false,
      isDetached: true
    };
  }
  let branchPart = body;
  let ahead = 0;
  let behind = 0;
  const bracketMatch = body.match(/^(.*?)\s+\[(.+)\]$/);
  if (bracketMatch) {
    branchPart = bracketMatch[1];
    const meta = bracketMatch[2];
    const aheadMatch = meta.match(/ahead (\d+)/);
    const behindMatch = meta.match(/behind (\d+)/);
    if (aheadMatch) ahead = Number(aheadMatch[1]);
    if (behindMatch) behind = Number(behindMatch[1]);
  }
  const dotsIdx = branchPart.indexOf("...");
  if (dotsIdx !== -1) {
    return {
      branch: branchPart.slice(0, dotsIdx),
      upstream: branchPart.slice(dotsIdx + 3),
      ahead,
      behind,
      isInitialCommit: false,
      isDetached: false
    };
  }
  return {
    branch: branchPart.trim() || "HEAD",
    ahead,
    behind,
    isInitialCommit: false,
    isDetached: false
  };
}
async function getRepoStatus(repoRoot) {
  const { stdout } = await runGit2(repoRoot, ["status", "--porcelain=v1", "-b", "-uall", "-z"]);
  const tokens = stdout.split("\0");
  const branchToken = tokens[0] ?? "## HEAD";
  const branchInfo = parseBranchHeader(branchToken);
  const files = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || token.length < 4) continue;
    const indexStatus = token[0];
    const workTreeStatus = token[1];
    const statusCode = `${indexStatus}${workTreeStatus}`;
    const filePath = toPosixRelPath(token.slice(3));
    let origPath;
    if (indexStatus === "R" || indexStatus === "C" || workTreeStatus === "R" || workTreeStatus === "C") {
      const next = tokens[i + 1];
      if (next) {
        origPath = toPosixRelPath(next);
        i += 1;
      }
    }
    const untracked = statusCode === "??";
    const conflicted = CONFLICT_CODES.has(statusCode);
    const staged = !untracked && !conflicted && indexStatus !== " ";
    const unstaged = !untracked && !conflicted && workTreeStatus !== " ";
    files.push({
      path: filePath,
      origPath,
      indexStatus,
      workTreeStatus,
      staged,
      unstaged,
      untracked,
      conflicted,
      statusCode: untracked ? "?" : statusCode.trim() || statusCode
    });
  }
  let isInitialCommit = branchInfo.isInitialCommit;
  if (!isInitialCommit) {
    isInitialCommit = !await hasHeadCommit(repoRoot);
  }
  return {
    repoRoot,
    repoName: path4.basename(repoRoot),
    branch: branchInfo.branch,
    upstream: branchInfo.upstream,
    ahead: branchInfo.ahead,
    behind: branchInfo.behind,
    isInitialCommit,
    isDetached: branchInfo.isDetached,
    hasConflicts: files.some((f) => f.conflicted),
    files
  };
}
function truncateDiff(text, maxBytes) {
  const buf = Buffer.from(text, "utf8");
  if (buf.byteLength <= maxBytes) return text;
  const sliced = buf.subarray(0, maxBytes).toString("utf8");
  const lastNewline = sliced.lastIndexOf("\n");
  const safeSlice = lastNewline > maxBytes * 0.5 ? sliced.slice(0, lastNewline) : sliced;
  const kb = (buf.byteLength / 1024).toFixed(1);
  return `${safeSlice}

... [Diff \u5DF2\u622A\u65AD\uFF1A\u539F\u59CB\u603B\u5927\u5C0F ${kb} KB\uFF0C\u5DF2\u4FDD\u7559\u524D ${(maxBytes / 1024).toFixed(0)} KB] ...`;
}
function buildUntrackedDiff(repoRoot, relPath, maxBytes) {
  const { absPath } = assertPathInsideRepo(repoRoot, relPath);
  if (!fs4.existsSync(absPath)) {
    return `--- /dev/null
+++ b/${relPath}
(\u6587\u4EF6\u5DF2\u4E0D\u5B58\u5728)`;
  }
  const stat = fs4.statSync(absPath);
  if (stat.isDirectory()) {
    return `diff --git a/${relPath} b/${relPath}
(\u76EE\u5F55\uFF1A${relPath})`;
  }
  const maxRead = Math.min(stat.size, maxBytes * 2);
  const fd = fs4.openSync(absPath, "r");
  try {
    const buffer = Buffer.alloc(maxRead);
    const bytesRead = fs4.readSync(fd, buffer, 0, maxRead, 0);
    const sample = buffer.subarray(0, Math.min(bytesRead, 4096));
    if (sample.includes(0)) {
      return `diff --git a/${relPath} b/${relPath}
new file mode 100644
Binary file ${relPath} (${stat.size} bytes)`;
    }
    const content = buffer.subarray(0, bytesRead).toString("utf8");
    const lines = content.split(/\r?\n/);
    if (lines.length > 0 && lines[lines.length - 1] === "") {
      lines.pop();
    }
    const body = lines.map((l) => `+${l}`).join("\n");
    const header = `diff --git a/${relPath} b/${relPath}
new file mode 100644
--- /dev/null
+++ b/${relPath}
@@ -0,0 +1,${Math.max(lines.length, 1)} @@
`;
    return truncateDiff(`${header}${body}`, maxBytes);
  } finally {
    fs4.closeSync(fd);
  }
}
async function getFileDiff(repoRoot, filePath, opts = {}) {
  const maxBytes = opts.maxBytes ?? DEFAULT_DIFF_MAX_BYTES;
  const { relPath } = assertPathInsideRepo(repoRoot, filePath);
  const status = await getRepoStatus(repoRoot);
  const entry = status.files.find((f) => f.path === relPath);
  if (entry?.untracked && !opts.staged) {
    return buildUntrackedDiff(repoRoot, relPath, maxBytes);
  }
  if (opts.staged) {
    const { stdout } = await runGit2(repoRoot, ["diff", "--cached", "--", relPath]);
    if (stdout.trim()) return truncateDiff(stdout, maxBytes);
    return "(\u8BE5\u6587\u4EF6\u5728\u6682\u5B58\u533A\u65E0\u5DEE\u5F02)";
  }
  if (opts.wholeFile && entry?.staged && entry.unstaged && await hasHeadCommit(repoRoot)) {
    const paths = entry.origPath ? [entry.origPath, relPath] : [relPath];
    const { stdout } = await runGit2(repoRoot, ["diff", "HEAD", "--", ...paths]);
    return truncateDiff(stdout, maxBytes);
  }
  const { stdout: workingDiff } = await runGit2(repoRoot, ["diff", "--", relPath]);
  if (workingDiff.trim()) {
    return truncateDiff(workingDiff, maxBytes);
  }
  const { stdout: cachedDiff } = await runGit2(repoRoot, ["diff", "--cached", "--", relPath]);
  if (cachedDiff.trim()) {
    return truncateDiff(cachedDiff, maxBytes);
  }
  if (entry?.untracked) {
    return buildUntrackedDiff(repoRoot, relPath, maxBytes);
  }
  return "(\u672A\u68C0\u6D4B\u5230\u6587\u672C\u5DEE\u5F02)";
}
async function getFilesCombinedDiff(repoRoot, files, maxBytes = 32 * 1024, staged = false) {
  const chunks = [];
  let usedBytes = 0;
  for (const file of files) {
    if (usedBytes >= maxBytes) {
      chunks.push(`
... [\u5269\u4F59\u6587\u4EF6 diff \u5DF2\u7701\u7565\uFF0C\u5171 ${files.length} \u4E2A\u6587\u4EF6] ...`);
      break;
    }
    const perFileLimit = Math.max(2048, Math.min(8192, maxBytes - usedBytes));
    const diff = await getFileDiff(repoRoot, file, { maxBytes: perFileLimit, staged, wholeFile: !staged });
    chunks.push(diff);
    usedBytes += Buffer.byteLength(diff, "utf8");
  }
  return truncateDiff(chunks.join("\n\n"), maxBytes);
}
function validateFileList(repoRoot, files) {
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const f of files) {
    const { relPath } = assertPathInsideRepo(repoRoot, f);
    if (!seen.has(relPath)) {
      seen.add(relPath);
      result.push(relPath);
    }
  }
  return result;
}
async function stageFiles(repoRoot, files) {
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  await runGit2(repoRoot, ["add", "-A", "--", ...valid]);
}
async function stageAll(repoRoot) {
  await runGit2(repoRoot, ["add", "-A"]);
}
async function unstageFiles(repoRoot, files) {
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  const hasHead = await hasHeadCommit(repoRoot);
  if (hasHead) {
    await runGit2(repoRoot, ["reset", "-q", "HEAD", "--", ...valid]);
  } else {
    await runGit2(repoRoot, ["rm", "--cached", "-r", "-q", "--ignore-unmatch", "--", ...valid]);
  }
}
async function unstageAll(repoRoot) {
  const hasHead = await hasHeadCommit(repoRoot);
  if (hasHead) {
    await runGit2(repoRoot, ["reset", "-q", "HEAD"]);
  } else {
    await runGit2(repoRoot, ["rm", "--cached", "-r", "-q", "--ignore-unmatch", "."]);
  }
}
function assertNotNestedRepository(repoRoot, relPath) {
  const { absPath } = assertPathInsideRepo(repoRoot, relPath);
  let stat;
  try {
    stat = fs4.lstatSync(absPath);
  } catch {
    return;
  }
  if (!stat.isDirectory()) return;
  if (fs4.existsSync(path4.join(absPath, ".git"))) {
    throw new Error(
      `${relPath} \u662F\u4E00\u4E2A\u672A\u8DDF\u8E2A\u7684\u5D4C\u5957 Git \u4ED3\u5E93\uFF0C\u653E\u5F03\u6539\u52A8\u4F1A\u5220\u9664\u4ED3\u5E93\u5185\u7684\u6240\u6709\u63D0\u4EA4\u3002\u8BF7\u5148\u628A\u5B83\u79FB\u51FA\u5DE5\u4F5C\u533A\uFF0C\u6216\u624B\u52A8\u5904\u7406\u3002`
    );
  }
}
function normalizeEntryKey(relPath) {
  return relPath.replace(/\/+$/, "");
}
async function restoreWorktreeFromIndex(repoRoot, relPath) {
  try {
    await runGit2(repoRoot, ["restore", "--worktree", "--", relPath]);
  } catch {
    await runGit2(repoRoot, ["checkout", "--", relPath]);
  }
}
async function discardFiles(repoRoot, files, opts = {}) {
  const side = opts.side ?? "worktree";
  const valid = validateFileList(repoRoot, files);
  if (valid.length === 0) return;
  const status = await getRepoStatus(repoRoot);
  const entryMap = new Map(status.files.map((f) => [normalizeEntryKey(f.path), f]));
  const hasHead = await hasHeadCommit(repoRoot);
  const toDelete = [];
  const toRestoreFromIndex = [];
  const toRestoreFromHead = [];
  const toUnstage = [];
  for (const rawPath of valid) {
    const entry = entryMap.get(normalizeEntryKey(rawPath));
    if (!entry) continue;
    if (side === "worktree" && entry.staged && !entry.unstaged && !entry.untracked) continue;
    if (entry.untracked) {
      toDelete.push(entry.path);
      continue;
    }
    const newInIndex = entry.indexStatus === "A" || !hasHead;
    if (entry.origPath) {
      if (side === "all") {
        await runGit2(repoRoot, ["reset", "-q", "HEAD", "--", entry.origPath, entry.path]);
        await runGit2(repoRoot, ["checkout", "HEAD", "--", entry.origPath]);
        toDelete.push(entry.path);
      } else {
        await restoreWorktreeFromIndex(repoRoot, entry.path);
        await restoreWorktreeFromIndex(repoRoot, entry.origPath);
      }
      continue;
    }
    if (side === "all") {
      if (newInIndex) {
        toUnstage.push(entry.path);
        toDelete.push(entry.path);
      } else {
        toRestoreFromHead.push(entry.path);
      }
      continue;
    }
    toRestoreFromIndex.push(entry.path);
  }
  for (const relPath of [...toDelete, ...toUnstage]) {
    assertNotNestedRepository(repoRoot, relPath);
  }
  if (toUnstage.length > 0) {
    await runGit2(repoRoot, ["rm", "--cached", "-r", "-q", "--ignore-unmatch", "--", ...toUnstage]);
  }
  for (const relPath of toDelete) {
    const { absPath } = assertPathInsideRepo(repoRoot, relPath);
    fs4.rmSync(absPath, { recursive: true, force: true });
  }
  for (const relPath of toRestoreFromIndex) {
    await restoreWorktreeFromIndex(repoRoot, relPath);
  }
  if (toRestoreFromHead.length > 0) {
    await runGit2(repoRoot, ["checkout", "HEAD", "--", ...toRestoreFromHead]);
  }
}
function appendSessionTrailer(message, sessionTrailer) {
  const trimmed = message.trim();
  if (!sessionTrailer || !sessionTrailer.trim()) {
    return trimmed;
  }
  if (/^Antigravity-Session:/im.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}

Antigravity-Session: ${sessionTrailer.trim()}`;
}
async function commitFiles(repoRoot, opts) {
  const rawMessage = opts.message?.trim();
  if (!rawMessage) {
    throw new Error("Commit message \u4E0D\u80FD\u4E3A\u7A7A");
  }
  const finalMessage = appendSessionTrailer(rawMessage, opts.sessionTrailer);
  if (opts.expectedStaged && (opts.files?.length || opts.stageAll)) {
    throw new Error("\u6682\u5B58\u533A\u63D0\u4EA4\u4E0D\u80FD\u540C\u65F6\u6307\u5B9A\u5DE5\u4F5C\u533A\u6587\u4EF6");
  }
  const requestedFiles = opts.files && opts.files.length > 0 ? validateFileList(repoRoot, opts.files) : [];
  if (requestedFiles.length > 0) {
    const status = await getRepoStatus(repoRoot);
    const entryMap = new Map(status.files.map((f) => [f.path, f]));
    const targetSet = new Set(requestedFiles);
    const activeTargets = requestedFiles.filter((f) => entryMap.has(f));
    if (activeTargets.length !== requestedFiles.length) {
      throw new Error("\u6240\u9009\u6587\u4EF6\u8303\u56F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u786E\u8BA4");
    }
    const untrackedTargets = activeTargets.filter((f) => entryMap.get(f)?.untracked);
    const otherStaged = status.files.filter((f) => f.staged && !targetSet.has(f.path)).map((f) => f.path);
    const hasHead = await hasHeadCommit(repoRoot);
    if (!hasHead) {
      if (otherStaged.length > 0) {
        await unstageFiles(repoRoot, otherStaged);
      }
      try {
        await runGit2(repoRoot, ["add", "-A", "--", ...activeTargets]);
        await runGit2(repoRoot, ["commit", "-F", "-"], { input: `${finalMessage}
` });
      } finally {
        if (otherStaged.length > 0) {
          await runGit2(repoRoot, ["add", "-A", "--", ...otherStaged]).catch(() => void 0);
        }
      }
    } else {
      if (untrackedTargets.length > 0) {
        await runGit2(repoRoot, ["add", "-A", "--", ...untrackedTargets]);
      }
      const commitPaths = new Set(activeTargets);
      for (const f of activeTargets) {
        const entry = entryMap.get(f);
        if (entry?.origPath) commitPaths.add(entry.origPath);
      }
      try {
        const commitArgs2 = ["commit", "--only"];
        if (opts.amend) commitArgs2.push("--amend");
        commitArgs2.push("-F", "-", "--", ...commitPaths);
        await runGit2(repoRoot, commitArgs2, { input: `${finalMessage}
` });
      } catch (err) {
        if (untrackedTargets.length > 0) {
          await unstageFiles(repoRoot, untrackedTargets).catch(() => void 0);
        }
        throw err;
      }
    }
    const { stdout: headHash2 } = await runGit2(repoRoot, ["rev-parse", "HEAD"]);
    const { stdout: shortHash2 } = await runGit2(repoRoot, ["rev-parse", "--short", "HEAD"]);
    return {
      hash: headHash2.trim(),
      shortHash: shortHash2.trim(),
      subject: finalMessage.split(/\r?\n/)[0] ?? "",
      committedFiles: activeTargets
    };
  }
  if (opts.stageAll) {
    await stageAll(repoRoot);
  }
  const statusBefore = await getRepoStatus(repoRoot);
  const stagedFiles = statusBefore.files.filter((f) => f.staged).map((f) => f.path);
  if (opts.expectedStaged && !samePaths(opts.expectedStaged, stagedFiles)) {
    throw new Error("\u6682\u5B58\u8303\u56F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u786E\u8BA4\u63D0\u4EA4\u6587\u4EF6");
  }
  if (stagedFiles.length === 0 && !opts.amend) {
    throw new Error("\u6682\u5B58\u533A\u4E3A\u7A7A\uFF0C\u6CA1\u6709\u53EF\u63D0\u4EA4\u7684\u6587\u4EF6\uFF08\u8BF7\u5148\u6682\u5B58\u6587\u4EF6\u6216\u52FE\u9009 stageAll\uFF09");
  }
  const commitArgs = ["commit"];
  if (opts.amend) commitArgs.push("--amend");
  commitArgs.push("-F", "-");
  await runGit2(repoRoot, commitArgs, { input: `${finalMessage}
` });
  const { stdout: headHash } = await runGit2(repoRoot, ["rev-parse", "HEAD"]);
  const { stdout: shortHash } = await runGit2(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return {
    hash: headHash.trim(),
    shortHash: shortHash.trim(),
    subject: finalMessage.split(/\r?\n/)[0] ?? "",
    committedFiles: stagedFiles
  };
}
async function listBranches(repoRoot) {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) {
    const status = await getRepoStatus(repoRoot);
    return [
      {
        name: status.branch,
        current: true,
        remote: false
      }
    ];
  }
  const format = "%(HEAD)%1f%(refname:short)%1f%(refname)%1f%(upstream:short)%1f%(contents:subject)";
  const { stdout } = await runGit2(repoRoot, [
    "for-each-ref",
    `--format=${format}`,
    "--sort=-committerdate",
    "refs/heads",
    "refs/remotes"
  ]);
  const branches = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [headMark, shortName, fullRef, upstream, subject] = line.split("");
    if (shortName.endsWith("/HEAD")) continue;
    branches.push({
      name: shortName,
      current: headMark === "*",
      remote: fullRef?.startsWith("refs/remotes/") ?? false,
      upstream: upstream || void 0,
      lastCommitSubject: subject || void 0
    });
  }
  return branches;
}
var BranchNotMergedError = class extends Error {
  code = "BRANCH_NOT_MERGED";
  branch;
  constructor(branch) {
    super(`\u5206\u652F ${branch} \u5305\u542B\u5C1A\u672A\u5408\u5E76\u7684\u63D0\u4EA4\uFF0C\u5E38\u89C4\u5220\u9664\u5DF2\u88AB\u62D2\u7EDD\u3002\u5982\u9700\u7EE7\u7EED\uFF0C\u8BF7\u786E\u8BA4\u5F3A\u5236\u5220\u9664\uFF08git branch -D\uFF09\u3002`);
    this.name = "BranchNotMergedError";
    this.branch = branch;
  }
};
async function checkoutBranch(repoRoot, name, create = false) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("\u5206\u652F\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
  if (create) {
    await runGit2(repoRoot, ["checkout", "-b", trimmed]);
  } else {
    await runGit2(repoRoot, ["checkout", trimmed]);
  }
}
async function deleteBranch(repoRoot, name, force = false) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.startsWith("-")) {
    throw new Error("\u5206\u652F\u540D\u79F0\u65E0\u6548");
  }
  try {
    await runGit2(repoRoot, ["show-ref", "--verify", "--quiet", "--", `refs/heads/${trimmed}`]);
  } catch {
    throw new Error(`\u672C\u5730\u5206\u652F ${trimmed} \u4E0D\u5B58\u5728`);
  }
  let currentBranch = "";
  try {
    const { stdout } = await runGit2(repoRoot, ["symbolic-ref", "--short", "HEAD"]);
    currentBranch = stdout.trim();
  } catch {
  }
  if (currentBranch === trimmed) {
    throw new Error(`\u5F53\u524D\u6B63\u5728\u4F7F\u7528\u5206\u652F ${trimmed}\uFF0C\u65E0\u6CD5\u5220\u9664\u3002\u8BF7\u5148\u5207\u6362\u5230\u5176\u4ED6\u5206\u652F\u3002`);
  }
  try {
    await runGit2(repoRoot, ["branch", force ? "-D" : "-d", "--", trimmed]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!force && /not fully merged/i.test(message)) {
      throw new BranchNotMergedError(trimmed);
    }
    throw err;
  }
}
async function listStashes(repoRoot) {
  const hasHead = await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const { stdout } = await runGit2(repoRoot, [
    "stash",
    "list",
    "--format=%gd%x1f%gs%x1f%cI"
  ]);
  const entries = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [ref, msg, date3] = line.split("");
    const idxMatch = ref.match(/stash@\{(\d+)\}/);
    const branchMatch = msg?.match(/^(?:WIP on|On) ([^:]+):\s*(.*)$/);
    entries.push({
      ref,
      index: idxMatch ? Number(idxMatch[1]) : entries.length,
      branch: branchMatch?.[1],
      message: branchMatch?.[2] || msg || "",
      date: date3 || void 0
    });
  }
  return entries;
}
async function pushStash(repoRoot, message, includeUntracked = true) {
  const args = ["stash", "push"];
  if (includeUntracked) args.push("-u");
  if (message?.trim()) args.push("-m", message.trim());
  const { stdout } = await runGit2(repoRoot, args);
  return stdout.trim() || "\u5DF2\u521B\u5EFA Stash";
}
async function popStash(repoRoot, ref = "stash@{0}") {
  const { stdout } = await runGit2(repoRoot, ["stash", "pop", ref]);
  return stdout.trim() || `\u5DF2\u5E94\u7528\u5E76\u79FB\u9664 ${ref}`;
}
async function dropStash(repoRoot, ref) {
  if (!/^stash@\{\d+\}$/.test(ref)) {
    throw new Error(`\u65E0\u6548\u7684 stash \u5F15\u7528\uFF1A${ref}`);
  }
  const { stdout } = await runGit2(repoRoot, ["stash", "drop", ref]);
  return stdout.trim() || `\u5DF2\u5220\u9664 ${ref}`;
}
function parseCommitRefs(decoration) {
  const refs = [];
  for (const raw of decoration.split(",")) {
    const token = raw.trim();
    if (!token) continue;
    if (token.startsWith("tag: ")) {
      refs.push({ name: token.slice("tag: ".length).trim(), kind: "tag", current: false });
      continue;
    }
    if (token.startsWith("HEAD -> ")) {
      refs.push({ name: token.slice("HEAD -> ".length).trim(), kind: "branch", current: true });
      continue;
    }
    if (token === "HEAD") {
      refs.push({ name: "HEAD", kind: "head", current: true });
      continue;
    }
    refs.push({ name: token, kind: "remote", current: false });
  }
  return refs;
}
function assertSafeRef(ref) {
  const trimmed = ref.trim();
  if (!trimmed || trimmed.startsWith("-") || /[\s~^:?*\[\\]/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684\u5F15\u7528\uFF1A${ref}`);
  }
  return trimmed;
}
async function getLog(repoRoot, limit = 25, opts = {}) {
  const hasHead = opts.ref ? true : await hasHeadCommit(repoRoot);
  if (!hasHead) return [];
  const bounded = Math.max(1, Math.min(limit, 400));
  const range = opts.ref ? assertSafeRef(opts.ref) : "HEAD";
  const { stdout } = await runGit2(repoRoot, [
    "log",
    range,
    "--skip=" + Math.max(0, Math.trunc(opts.skip ?? 0)),
    "-n",
    String(bounded),
    "--format=%H%x1f%h%x1f%an%x1f%cI%x1f%s%x1f%b%x1f%P%x1f%D%x1e"
  ]);
  const localBranches = /* @__PURE__ */ new Set();
  try {
    const { stdout: branchOut } = await runGit2(repoRoot, ["for-each-ref", "--format=%(refname:short)", "refs/heads"]);
    for (const name of branchOut.split(/\r?\n/)) {
      if (name.trim()) localBranches.add(name.trim());
    }
  } catch {
  }
  const entries = [];
  for (const record2 of stdout.split("")) {
    const trimmed = record2.trim();
    if (!trimmed) continue;
    const [hash, shortHash, author, date3, subject, body = "", parents = "", decoration = ""] = trimmed.split("");
    const sessionMatch = body.match(/Antigravity-Session:\s*([^\s\r\n]+)/i);
    entries.push({
      hash,
      shortHash,
      author,
      date: date3,
      subject,
      body: body.trim(),
      sessionId: sessionMatch?.[1],
      parents: parents.split(/\s+/).filter(Boolean),
      refs: parseCommitRefs(decoration).map((ref) => ({
        ...ref,
        kind: ref.kind === "remote" && localBranches.has(ref.name) ? "branch" : ref.kind
      }))
    });
  }
  return entries;
}
async function listTags(repoRoot, limit = 100) {
  try {
    const { stdout } = await runGit2(repoRoot, [
      "for-each-ref",
      // `%(*objectname)` peels an annotated tag to the commit it points at;
      // `%(objectname)` on its own would hand back the tag object instead.
      "--format=%(refname:short)%1f%(objectname)%1f%(*objectname)%1f%(contents:subject)",
      "--sort=-creatordate",
      "refs/tags"
    ]);
    const tags = [];
    for (const line of stdout.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const [name, objectHash, peeledHash, subject] = line.split("");
      const hash = peeledHash || objectHash;
      if (!name || !hash) continue;
      tags.push({ name, hash, subject: subject || void 0 });
      if (tags.length >= limit) break;
    }
    return tags;
  } catch {
    return [];
  }
}
async function getCommitFileDiff(repoRoot, hash, opts = {}) {
  const trimmed = hash.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash}`);
  }
  const maxBytes = opts.maxBytes ?? DEFAULT_DIFF_MAX_BYTES;
  const base = await firstParentOf(repoRoot, trimmed) ?? EMPTY_TREE;
  const args = ["diff", "-M", "--patch", base, trimmed];
  if (opts.path) {
    const paths = [opts.path];
    if (opts.origPath && opts.origPath !== opts.path) paths.push(opts.origPath);
    args.push("--", ...paths);
  }
  const { stdout } = await runGit2(repoRoot, args);
  if (!stdout.trim()) return "(\u8BE5\u6587\u4EF6\u5728\u6B64\u63D0\u4EA4\u4E2D\u6CA1\u6709\u6587\u672C\u5DEE\u5F02)";
  return truncateDiff(stdout, maxBytes);
}
var UNTRACKED_STATS_MAX_FILES = 200;
var UNTRACKED_STATS_MAX_BYTES = 2 * 1024 * 1024;
function countTextLines(absPath, byteBudget) {
  let fd;
  try {
    fd = fs4.openSync(absPath, "r");
  } catch {
    return { lines: 0, bytes: 0 };
  }
  try {
    const buffer = Buffer.alloc(64 * 1024);
    let lines = 0;
    let read = 0;
    let lastByte = -1;
    let binary = false;
    while (read < byteBudget) {
      const bytes = fs4.readSync(fd, buffer, 0, Math.min(buffer.length, byteBudget - read), null);
      if (bytes === 0) break;
      for (let i = 0; i < bytes; i += 1) {
        const byte = buffer[i];
        if (byte === 0) {
          binary = true;
          break;
        }
        if (byte === 10) lines += 1;
      }
      if (binary) break;
      lastByte = buffer[bytes - 1];
      read += bytes;
    }
    if (binary) return { lines: 0, bytes: -1 };
    const total = lastByte === -1 || lastByte === 10 ? lines : lines + 1;
    return { lines: total, bytes: read };
  } finally {
    fs4.closeSync(fd);
  }
}
async function getChangeStats(repoRoot, files) {
  const hasHead = await hasHeadCommit(repoRoot);
  const [stagedOut, worktreeOut] = await Promise.all([
    hasHead ? runGit2(repoRoot, ["diff", "--cached", "--numstat", "-z"]).then((r) => r.stdout) : (
      // Unborn HEAD: the index against nothing is exactly "all staged files".
      runGit2(repoRoot, ["diff", "--cached", EMPTY_TREE, "--numstat", "-z"]).then((r) => r.stdout).catch(() => "")
    ),
    runGit2(repoRoot, ["diff", "--numstat", "-z"]).then((r) => r.stdout).catch(() => "")
  ]);
  let additions = 0;
  let deletions = 0;
  let hasBinary = false;
  for (const out of [stagedOut, worktreeOut]) {
    for (const entry of parseNumstatZ(out)) {
      if (entry.additions === null) {
        hasBinary = true;
        continue;
      }
      additions += entry.additions;
      deletions += entry.deletions ?? 0;
    }
  }
  let partial2 = false;
  let scanned = 0;
  for (const file of files) {
    if (!file.untracked) continue;
    if (scanned >= UNTRACKED_STATS_MAX_FILES) {
      partial2 = true;
      break;
    }
    scanned += 1;
    let absPath;
    try {
      absPath = assertPathInsideRepo(repoRoot, file.path).absPath;
    } catch {
      continue;
    }
    let stat;
    try {
      stat = fs4.statSync(absPath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    if (stat.size > UNTRACKED_STATS_MAX_BYTES) {
      partial2 = true;
      continue;
    }
    const counted = countTextLines(absPath, UNTRACKED_STATS_MAX_BYTES);
    if (counted.bytes < 0) {
      hasBinary = true;
      continue;
    }
    additions += counted.lines;
  }
  let lastChangeAt;
  let newest = 0;
  for (const file of files) {
    try {
      const { absPath } = assertPathInsideRepo(repoRoot, file.path);
      const mtime = fs4.statSync(absPath).mtimeMs;
      if (mtime > newest) {
        newest = mtime;
        lastChangeAt = new Date(mtime).toISOString();
      }
    } catch {
    }
  }
  return { additions, deletions, hasBinary, partial: partial2, lastChangeAt };
}
var EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
async function firstParentOf(repoRoot, hash) {
  try {
    const { stdout } = await runGit2(repoRoot, ["rev-parse", "--verify", "--quiet", `${hash}^1`]);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}
async function getCommitSummary(repoRoot, hash, limit = 400) {
  const trimmed = hash.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash}`);
  }
  const base = await firstParentOf(repoRoot, trimmed) ?? EMPTY_TREE;
  const diffArgs = ["diff", "-M", "-z"];
  const [{ stdout: numstatOut }, { stdout: statusOut }] = await Promise.all([
    runGit2(repoRoot, [...diffArgs, "--numstat", base, trimmed]),
    runGit2(repoRoot, [...diffArgs, "--name-status", base, trimmed])
  ]);
  const statuses = parseNameStatusZ(statusOut);
  const files = [];
  let additions = 0;
  let deletions = 0;
  let hasBinary = false;
  let truncated = false;
  for (const entry of parseNumstatZ(numstatOut)) {
    if (files.length >= limit) {
      truncated = true;
      break;
    }
    const status = statuses.get(entry.path) ?? statuses.get(entry.origPath ?? entry.path) ?? "M";
    if (entry.additions === null) hasBinary = true;
    else {
      additions += entry.additions;
      deletions += entry.deletions ?? 0;
    }
    files.push({
      path: entry.path,
      origPath: entry.origPath,
      status,
      additions: entry.additions,
      deletions: entry.deletions
    });
  }
  return { hash: trimmed, files, additions, deletions, hasBinary, truncated };
}
function parseNumstatZ(stdout) {
  const tokens = stdout.split("\0");
  const entries = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;
    const firstTab = token.indexOf("	");
    const secondTab = token.indexOf("	", firstTab + 1);
    if (firstTab === -1 || secondTab === -1) continue;
    const addRaw = token.slice(0, firstTab);
    const delRaw = token.slice(firstTab + 1, secondTab);
    const pathPart = token.slice(secondTab + 1);
    const additions = addRaw === "-" ? null : Number(addRaw);
    const deletions = delRaw === "-" ? null : Number(delRaw);
    if (pathPart) {
      entries.push({ path: pathPart, additions, deletions });
    } else {
      const origPath = tokens[i + 1] ?? "";
      const newPath = tokens[i + 2] ?? "";
      i += 2;
      if (newPath) entries.push({ path: newPath, origPath: origPath || void 0, additions, deletions });
    }
  }
  return entries;
}
function parseNameStatusZ(stdout) {
  const tokens = stdout.split("\0");
  const statuses = /* @__PURE__ */ new Map();
  for (let i = 0; i < tokens.length; i += 1) {
    const code = tokens[i];
    if (!code) continue;
    if (code.startsWith("R") || code.startsWith("C")) {
      const origPath = tokens[i + 1] ?? "";
      const newPath = tokens[i + 2] ?? "";
      i += 2;
      if (newPath) statuses.set(newPath, code[0]);
      if (origPath) statuses.set(origPath, code[0]);
      continue;
    }
    const path9 = tokens[i + 1] ?? "";
    i += 1;
    if (path9) statuses.set(path9, code[0]);
  }
  return statuses;
}
async function getCommitDetail(repoRoot, hash, maxBytes = DEFAULT_DIFF_MAX_BYTES) {
  if (!/^[0-9a-fA-F]{4,40}$/.test(hash.trim())) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash}`);
  }
  const { stdout } = await runGit2(repoRoot, ["show", "--stat", "--patch", hash.trim()]);
  return truncateDiff(stdout, maxBytes);
}
async function fetchRemote(repoRoot) {
  const { stdout, stderr } = await runGit2(repoRoot, ["fetch", "--all", "--prune"], {
    timeoutMs: GIT_NETWORK_TIMEOUT_MS
  });
  return (stdout || stderr || "Fetch \u5B8C\u6210").trim();
}
async function mergeInProgress(repoRoot) {
  try {
    const { stdout } = await runGit2(repoRoot, ["rev-parse", "--verify", "--quiet", "MERGE_HEAD"]);
    return Boolean(stdout.trim());
  } catch {
    return false;
  }
}
async function pullRemote(repoRoot) {
  const wasMerging = await mergeInProgress(repoRoot);
  try {
    const { stdout, stderr } = await runGit2(repoRoot, ["pull"], {
      timeoutMs: GIT_NETWORK_TIMEOUT_MS
    });
    return (stdout || stderr || "Pull \u5B8C\u6210").trim();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (wasMerging || !await mergeInProgress(repoRoot)) throw err;
    try {
      await runGit2(repoRoot, ["merge", "--abort"]);
    } catch (abortErr) {
      const detail = abortErr instanceof Error ? abortErr.message : String(abortErr);
      throw new Error(
        `${message}

\u62C9\u53D6\u4EA7\u751F\u51B2\u7A81\uFF0C\u4E14\u81EA\u52A8\u53D6\u6D88\u5408\u5E76\u5931\u8D25\uFF08${detail}\uFF09\u3002\u4ED3\u5E93\u4ECD\u5904\u4E8E\u5408\u5E76\u4E2D\uFF0C\u8BF7\u624B\u52A8\u6267\u884C git merge --abort\u3002`
      );
    }
    throw new Error(
      `${message}

\u62C9\u53D6\u4EA7\u751F\u51B2\u7A81\uFF0C\u5DF2\u81EA\u52A8\u53D6\u6D88\u8FD9\u6B21\u5408\u5E76\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002\u8BF7\u5148\u624B\u52A8\u5904\u7406\u672C\u5730\u6539\u52A8\uFF0C\u6216\u6539\u7528 fetch + \u624B\u52A8\u5408\u5E76\u3002`
    );
  }
}
async function resolvePushRemote(repoRoot, branch) {
  try {
    const { stdout } = await runGit2(repoRoot, [
      "for-each-ref",
      "--format=%(upstream:remotename)",
      `refs/heads/${branch}`
    ]);
    const configured = stdout.trim();
    if (configured) return configured;
  } catch {
  }
  try {
    const { stdout } = await runGit2(repoRoot, ["remote"]);
    const remotes = stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (remotes.includes("origin")) return "origin";
    return remotes[0] ?? null;
  } catch {
    return null;
  }
}
async function pushRemote(repoRoot, setUpstream = false) {
  const status = await getRepoStatus(repoRoot);
  const args = ["push"];
  if (setUpstream) {
    const remote = await resolvePushRemote(repoRoot, status.branch);
    if (!remote) {
      throw new Error("\u5F53\u524D\u4ED3\u5E93\u6CA1\u6709\u914D\u7F6E\u4EFB\u4F55\u8FDC\u7AEF\uFF0C\u65E0\u6CD5\u63A8\u9001\u3002\u8BF7\u5148\u6267\u884C git remote add\u3002");
    }
    args.push("-u", remote, status.branch);
  }
  const { stdout, stderr } = await runGit2(repoRoot, args, { timeoutMs: GIT_NETWORK_TIMEOUT_MS });
  return (stdout || stderr || "Push \u5B8C\u6210").trim();
}
function assertCommitHash(hash) {
  const trimmed = hash.trim();
  if (!/^[0-9a-fA-F]{4,40}$/.test(trimmed)) {
    throw new Error(`\u65E0\u6548\u7684 commit hash\uFF1A${hash}`);
  }
  return trimmed;
}
async function assertNoOperationInProgress(repoRoot) {
  const markers = [
    ["MERGE_HEAD", "\u5408\u5E76"],
    ["REVERT_HEAD", "\u8FD8\u539F\uFF08revert\uFF09"],
    ["CHERRY_PICK_HEAD", "\u62E3\u9009\uFF08cherry-pick\uFF09"]
  ];
  for (const [marker, label] of markers) {
    try {
      const { stdout } = await runGit2(repoRoot, ["rev-parse", "--verify", "--quiet", marker]);
      if (stdout.trim()) {
        throw new Error(
          `\u4ED3\u5E93\u6B63\u5904\u4E8E${label}\u8FC7\u7A0B\u4E2D\uFF0C\u8BF7\u5148\u5728\u7EC8\u7AEF\u5B8C\u6210\u6216\u4E2D\u6B62\u5B83\uFF08git ${marker === "MERGE_HEAD" ? "merge" : marker === "REVERT_HEAD" ? "revert" : "cherry-pick"} --abort\uFF09\u3002`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("\u4ED3\u5E93\u6B63\u5904\u4E8E")) throw err;
    }
  }
}
async function revertCommit(repoRoot, hash, opts = {}) {
  const target = assertCommitHash(hash);
  await assertNoOperationInProgress(repoRoot);
  if (!await hasHeadCommit(repoRoot)) {
    throw new Error("\u5F53\u524D\u5206\u652F\u8FD8\u6CA1\u6709\u4EFB\u4F55\u63D0\u4EA4\uFF0C\u6CA1\u6709\u53EF\u8FD8\u539F\u7684\u5185\u5BB9\u3002");
  }
  let parents = [];
  try {
    const { stdout } = await runGit2(repoRoot, ["rev-list", "--parents", "-n", "1", target]);
    parents = stdout.trim().split(/\s+/).slice(1).filter(Boolean);
  } catch {
    throw new Error(`\u63D0\u4EA4 ${target} \u4E0D\u5728\u5F53\u524D\u4ED3\u5E93\u4E2D\u3002`);
  }
  if (parents.length > 1) {
    throw new Error(
      "\u8FD9\u662F\u5408\u5E76\u63D0\u4EA4\uFF08merge commit\uFF09\uFF0C\u8FD8\u539F\u5B83\u9700\u8981\u6307\u5B9A\u4E3B\u7EBF\u5206\u652F\uFF0C\u9762\u677F\u6682\u4E0D\u652F\u6301\u3002\u8BF7\u5728\u7EC8\u7AEF\u6267\u884C git revert -m 1 <hash>\u3002"
    );
  }
  const targetPaths = await pathsChangedByCommit(repoRoot, target);
  if (targetPaths.length === 0) {
    throw new Error(`\u63D0\u4EA4 ${target.slice(0, 7)} \u6CA1\u6709\u53EF\u8FD8\u539F\u7684\u6587\u4EF6\u6539\u52A8\uFF08\u4F8B\u5982\u7A7A\u63D0\u4EA4\uFF09\u3002`);
  }
  try {
    await runGit2(repoRoot, ["revert", "--no-commit", target]);
  } catch (err) {
    const conflicted = (await getRepoStatus(repoRoot).catch(() => null))?.files.filter((f) => f.conflicted).map((f) => f.path) ?? [];
    await abortRevertQuietly(repoRoot);
    const detail = err instanceof Error ? err.message : String(err);
    if (conflicted.length > 0 || /conflict|冲突/i.test(detail)) {
      throw new Error(
        conflicted.length > 0 ? `\u8FD8\u539F ${target.slice(0, 7)} \u65F6\u53D1\u751F\u51B2\u7A81\uFF08${conflicted.join("\u3001")}\uFF09\uFF0C\u5DF2\u81EA\u52A8\u53D6\u6D88\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002` : `\u8FD8\u539F ${target.slice(0, 7)} \u65F6\u53D1\u751F\u51B2\u7A81\uFF0C\u5DF2\u81EA\u52A8\u53D6\u6D88\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002`
      );
    }
    if (/overwritten|local changes|would be/i.test(detail)) {
      throw new Error(
        `\u8FD8\u539F ${target.slice(0, 7)} \u7684\u76EE\u6807\u6587\u4EF6\u91CC\u6709\u672A\u63D0\u4EA4\u7684\u4FEE\u6539\uFF0C\u5DF2\u53D6\u6D88\uFF0C\u5DE5\u4F5C\u533A\u672A\u6539\u52A8\u3002\u8BF7\u5148\u63D0\u4EA4\u6216\u6536\u8D77\u8FD9\u4E9B\u6539\u52A8\u3002`
      );
    }
    throw new Error(`\u8FD8\u539F ${target.slice(0, 7)} \u5931\u8D25\uFF1A${detail}`);
  }
  const { stdout: changedOut } = await runGit2(repoRoot, [
    "diff",
    "--cached",
    "--name-only",
    "--no-renames",
    "--",
    ...targetPaths
  ]);
  const changed = changedOut.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (changed.length === 0) {
    await abortRevertQuietly(repoRoot);
    throw new Error(`\u63D0\u4EA4 ${target.slice(0, 7)} \u5DF2\u7ECF\u88AB\u8FD8\u539F\u8FC7\u4E86\uFF0C\u6CA1\u6709\u65B0\u7684\u6539\u52A8\u53EF\u4EE5\u63D0\u4EA4\u3002`);
  }
  const subject = opts.message?.trim() || await defaultRevertMessage(repoRoot, target);
  try {
    await runGit2(repoRoot, ["commit", "--only", "-F", "-", "--", ...changed], {
      input: `${subject}
`
    });
  } catch (err) {
    await runGit2(repoRoot, ["reset", "--quiet", "--", ...changed]).catch(() => void 0);
    await abortRevertQuietly(repoRoot);
    throw err;
  }
  const { stdout: headHash } = await runGit2(repoRoot, ["rev-parse", "HEAD"]);
  const { stdout: shortHash } = await runGit2(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return {
    hash: headHash.trim(),
    shortHash: shortHash.trim(),
    subject: subject.split(/\r?\n/)[0] ?? "",
    revertedFiles: changed
  };
}
async function defaultRevertMessage(repoRoot, target) {
  try {
    const { stdout: stdout2 } = await runGit2(repoRoot, ["rev-parse", "--git-path", "MERGE_MSG"]);
    const relPath = stdout2.trim();
    if (relPath) {
      const absPath = path4.isAbsolute(relPath) ? relPath : path4.join(repoRoot, relPath);
      if (fs4.existsSync(absPath)) {
        const text = fs4.readFileSync(absPath, "utf8").trim();
        if (text) return text;
      }
    }
  } catch {
  }
  const { stdout } = await runGit2(repoRoot, ["log", "-1", "--format=%s", target]);
  const subject = stdout.trim() || target.slice(0, 7);
  return `Revert "${subject}"

This reverts commit ${target}.`;
}
async function abortRevertQuietly(repoRoot) {
  try {
    await runGit2(repoRoot, ["revert", "--abort"]);
  } catch {
  }
}
function samePaths(expected, actual) {
  const set = new Set(expected);
  return set.size === actual.length && actual.every((file) => set.has(file));
}
async function resetToCommit(repoRoot, hash, mode = "mixed", expectedLoss) {
  const target = assertCommitHash(hash);
  await assertNoOperationInProgress(repoRoot);
  if (!await hasHeadCommit(repoRoot)) {
    throw new Error("\u5F53\u524D\u5206\u652F\u8FD8\u6CA1\u6709\u4EFB\u4F55\u63D0\u4EA4\uFF0C\u6CA1\u6709\u53EF\u91CD\u7F6E\u7684\u76EE\u6807\u3002");
  }
  await runGit2(repoRoot, ["rev-parse", "--verify", `${target}^{commit}`]);
  const { files: lostFiles, untracked: keptUntracked, collisions } = mode === "hard" ? await previewResetLoss(repoRoot, target) : { files: [], untracked: [], collisions: [] };
  if (collisions.length) {
    throw new Error("\u786C\u91CD\u7F6E\u4F1A\u8986\u76D6\u672A\u8DDF\u8E2A\u6216\u88AB\u5FFD\u7565\u7684\u6587\u4EF6\uFF0C\u8BF7\u5148\u79FB\u8D70\u6216\u5907\u4EFD\uFF1A" + collisions.join("\u3001"));
  }
  if (mode === "hard" && expectedLoss && !samePaths(expectedLoss, lostFiles)) {
    throw new Error("\u5F85\u4E22\u5F03\u6587\u4EF6\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u91CD\u7F6E\u9884\u89C8");
  }
  await runGit2(repoRoot, ["reset", `--${mode}`, target]);
  const { stdout: newHash } = await runGit2(repoRoot, ["rev-parse", "HEAD"]);
  const { stdout: shortHash } = await runGit2(repoRoot, ["rev-parse", "--short", "HEAD"]);
  return {
    hash: newHash.trim(),
    shortHash: shortHash.trim(),
    lostFiles: mode === "hard" ? lostFiles : [],
    keptUntracked
  };
}
async function createTag(repoRoot, name, hash, opts = {}) {
  const tagName = name.trim();
  const target = assertCommitHash(hash);
  if (!tagName) throw new Error("\u6807\u7B7E\u540D\u4E0D\u80FD\u4E3A\u7A7A");
  try {
    await runGit2(repoRoot, ["check-ref-format", `refs/tags/${tagName}`]);
  } catch {
    throw new Error(`\u4E0D\u662F\u5408\u6CD5\u7684\u6807\u7B7E\u540D\uFF1A${tagName}`);
  }
  if (tagName.startsWith("-")) {
    throw new Error(`\u6807\u7B7E\u540D\u4E0D\u80FD\u4EE5 - \u5F00\u5934\uFF1A${tagName}`);
  }
  try {
    const { stdout } = await runGit2(repoRoot, ["tag", "-l", tagName]);
    if (stdout.trim()) {
      throw new Error(`\u6807\u7B7E ${tagName} \u5DF2\u7ECF\u5B58\u5728\uFF0C\u4E0D\u4F1A\u8986\u76D6\uFF08\u5DF2\u5B58\u5728\u7684\u53D1\u5E03\u6807\u8BB0\u4E0D\u5E94\u88AB\u79FB\u52A8\uFF09\u3002`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("\u6807\u7B7E")) throw err;
    throw err;
  }
  await runGit2(repoRoot, ["rev-parse", "--verify", `${target}^{commit}`]);
  const args = ["tag"];
  const message = opts.message?.trim();
  if (message) args.push("-a", "-m", message);
  args.push(tagName, target);
  await runGit2(repoRoot, args);
  const { stdout: shortHash } = await runGit2(repoRoot, ["rev-parse", "--short", target]);
  return { name: tagName, hash: target, shortHash: shortHash.trim() };
}
async function pathsChangedByCommit(repoRoot, hash) {
  const base = await firstParentOf(repoRoot, hash) ?? EMPTY_TREE;
  const { stdout } = await runGit2(repoRoot, [
    "diff",
    "--name-only",
    "--no-renames",
    base,
    hash
  ]);
  return stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}
async function previewResetLoss(repoRoot, hash) {
  const target = assertCommitHash(hash);
  const [status, tree, others, ignoreCase] = await Promise.all([
    getRepoStatus(repoRoot),
    runGit2(repoRoot, ["ls-tree", "-rz", "--name-only", target + "^{commit}"]),
    runGit2(repoRoot, ["ls-files", "--others", "-z"]),
    runGit2(repoRoot, ["config", "--bool", "core.ignorecase"]).then((r) => r.stdout.trim() === "true", () => false)
  ]);
  const key = (name) => ignoreCase ? name.normalize("NFC").toLowerCase() : name;
  const targets = /* @__PURE__ */ new Set();
  const dirs = /* @__PURE__ */ new Set();
  for (const name of tree.stdout.split("\0")) {
    if (!name) continue;
    const path9 = key(name);
    targets.add(path9);
    for (let i = path9.indexOf("/"); i >= 0; i = path9.indexOf("/", i + 1)) dirs.add(path9.slice(0, i));
  }
  const collisions = others.stdout.split("\0").filter((name) => {
    if (!name) return false;
    const path9 = key(name.replace(/\/$/, ""));
    if (targets.has(path9) || dirs.has(path9)) return true;
    for (let i = path9.indexOf("/"); i >= 0; i = path9.indexOf("/", i + 1)) {
      if (targets.has(path9.slice(0, i))) return true;
    }
    return false;
  });
  return {
    files: status.files.filter((f) => !f.untracked).map((f) => f.path),
    untracked: status.files.filter((f) => f.untracked).map((f) => f.path),
    collisions
  };
}

// src/shared/commit-rules.ts
import fs5 from "node:fs";
import os4 from "node:os";
import path5 from "node:path";
var RULE_FILE_NAMES = ["AGENTS.md", "GEMINI.md", "CLAUDE.md"];
var RULE_SUBDIRS = [
  { parts: [".agents", "rules"], exts: [".md"] },
  { parts: [".gemini", "rules"], exts: [".md"] },
  { parts: [".cursor", "rules"], exts: [".md", ".mdc"] }
];
var MAX_RULE_EXCERPT_CHARS = 8e3;
var MAX_HISTORY_REFERENCE_COMMITS = 10;
var MAX_HISTORY_BODY_LINES = 6;
var MAX_HISTORY_BODY_CHARS = 300;
var MAX_HISTORY_EXCERPT_CHARS = 3600;
var COMMIT_SECTION_RE = /commit|提交|conventional|gitmoji|git\b|changelog|pr\s*title|语言规则|language|message\s*format|提交格式|提交信息|commit\s*template/i;
var COMMIT_FOCUS_RE = /commit|提交|conventional|gitmoji|message\s*format|提交格式|提交信息|commit\s*template|changelog/i;
var COMMIT_PREVIEW_HEADING_RE = /^#{1,6}[ \t]+[^\r\n]*(?:\b(?:commits?|committing|gitmoji)\b|Git[ \t]*提交|提交[ \t]*(?:信息|消息|说明|规范|规则|格式|模板|约定|要求|指南))/i;
var COMMIT_PREVIEW_LINE_RE = /\b(?:conventional commits?|gitmoji|commit (?:messages?|conventions?|formats?|templates?|rules?))\b|提交(?:信息|消息|说明|规范|规则|格式|模板|约定|要求)/i;
var KNOWN_EN_TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
  "add",
  "mod",
  "optm",
  "opt",
  "del",
  "update",
  "remove",
  "delete",
  "hotfix",
  "wip",
  "init",
  "merge",
  "security",
  "deps",
  "release",
  "config"
];
var KNOWN_ZH_TYPES = [
  "\u65B0\u589E",
  "\u4FEE\u590D",
  "\u4F18\u5316",
  "\u91CD\u6784",
  "\u6587\u6863",
  "\u6D4B\u8BD5",
  "\u6837\u5F0F",
  "\u914D\u7F6E",
  "\u6784\u5EFA",
  "\u6742\u9879",
  "\u56DE\u6EDA",
  "\u5220\u9664",
  "\u66F4\u65B0",
  "\u7279\u6027",
  "\u6027\u80FD",
  "\u8C03\u6574",
  "\u53D1\u5E03"
];
var KNOWN_TYPE_SET = /* @__PURE__ */ new Set([
  ...KNOWN_EN_TYPES,
  ...KNOWN_ZH_TYPES
]);
var TYPE_SYNONYMS = {
  feat: ["feat", "feature", "add", "new", "\u65B0\u589E", "\u7279\u6027", "\u529F\u80FD"],
  fix: ["fix", "bugfix", "hotfix", "bug", "\u4FEE\u590D", "\u4FEE\u6B63"],
  docs: ["docs", "doc", "\u6587\u6863"],
  style: ["style", "ui", "\u6837\u5F0F", "\u683C\u5F0F"],
  refactor: ["refactor", "mod", "modify", "update", "improve", "\u91CD\u6784", "\u4FEE\u6539", "\u8C03\u6574", "\u66F4\u65B0", "\u4F18\u5316"],
  perf: ["perf", "optm", "opt", "optimize", "performance", "\u4F18\u5316", "\u6027\u80FD"],
  test: ["test", "tests", "\u6D4B\u8BD5"],
  build: ["build", "\u6784\u5EFA", "\u6253\u5305"],
  ci: ["ci", "ops"],
  chore: ["chore", "config", "misc", "mod", "update", "del", "remove", "\u914D\u7F6E", "\u6742\u9879", "\u66F4\u65B0", "\u5220\u9664"],
  revert: ["revert", "rollback", "\u56DE\u6EDA"]
};
var EMOJI_MAP = {
  feat: "\u2728",
  fix: "\u{1F41B}",
  docs: "\u{1F4DD}",
  style: "\u{1F484}",
  refactor: "\u267B\uFE0F",
  perf: "\u26A1",
  test: "\u2705",
  build: "\u{1F4E6}",
  ci: "\u{1F477}",
  chore: "\u{1F527}",
  revert: "\u23EA"
};
function readIfFile(filePath) {
  try {
    if (fs5.existsSync(filePath) && fs5.statSync(filePath).isFile()) {
      return fs5.readFileSync(filePath, "utf8");
    }
  } catch {
  }
  return null;
}
function extractMarkdownSections(markdown, sectionRe) {
  const chunks = markdown.trim().split(/(?=^#{1,6}[ \t]+)/m);
  const kept = [];
  let activeBranchLevel = null;
  for (const chunk of chunks) {
    const headingMatch = chunk.match(/^(#{1,6})[ \t]+/);
    const level = headingMatch ? headingMatch[1].length : null;
    if (level !== null && activeBranchLevel !== null && level <= activeBranchLevel) {
      activeBranchLevel = null;
    }
    if (activeBranchLevel !== null) {
      kept.push(chunk);
      continue;
    }
    if (sectionRe.test(chunk)) {
      kept.push(chunk);
      if (level !== null) {
        activeBranchLevel = level;
      }
    }
  }
  return kept.join("\n\n").trim();
}
function extractCommitPreview(markdown) {
  const sections = extractMarkdownSections(markdown, COMMIT_PREVIEW_HEADING_RE);
  if (sections) return sections;
  return markdown.split(/\r?\n/).filter((line) => COMMIT_PREVIEW_LINE_RE.test(line)).join("\n").trim();
}
function extractRelevantRuleText(markdown) {
  const trimmed = markdown.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 3e3) return trimmed;
  const focused = extractMarkdownSections(trimmed, COMMIT_SECTION_RE);
  if (focused) {
    return focused.slice(0, 4e3);
  }
  return trimmed.slice(0, 2500);
}
function resolveGitDirSync(repoRoot) {
  const dotGit = path5.join(repoRoot, ".git");
  try {
    if (!fs5.existsSync(dotGit)) return null;
    const st = fs5.statSync(dotGit);
    if (st.isDirectory()) return dotGit;
    if (st.isFile()) {
      const content = fs5.readFileSync(dotGit, "utf8");
      const match = content.match(/^gitdir:\s*(.+)$/im);
      if (match) {
        return path5.resolve(repoRoot, match[1].trim());
      }
    }
  } catch {
  }
  return null;
}
function unquoteGitConfigValue(raw) {
  let val = raw.trim();
  if (val.startsWith('"') && val.endsWith('"') || val.startsWith("'") && val.endsWith("'")) {
    val = val.slice(1, -1);
  } else {
    val = val.replace(/\s+[#;].*$/, "").trim();
  }
  return val;
}
function readGitCommitTemplateSync(repoRoot) {
  const gitDir = resolveGitDirSync(repoRoot);
  if (!gitDir) return null;
  const configContent = readIfFile(path5.join(gitDir, "config"));
  if (!configContent) return null;
  const lines = configContent.split(/\r?\n/);
  let inCommitSection = false;
  let templateSetting = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith(";")) continue;
    const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      inCommitSection = secMatch[1].trim().toLowerCase() === "commit";
      continue;
    }
    if (inCommitSection) {
      const kvMatch = trimmed.match(/^template\s*=\s*(.+)$/i);
      if (kvMatch) {
        templateSetting = unquoteGitConfigValue(kvMatch[1]);
        break;
      }
    }
  }
  if (!templateSetting) return null;
  const expanded = templateSetting === "~" || templateSetting.startsWith("~/") ? path5.join(os4.homedir(), templateSetting.slice(2)) : templateSetting;
  const resolvedPath = path5.isAbsolute(expanded) ? expanded : path5.resolve(repoRoot, expanded);
  const rawTemplate = readIfFile(resolvedPath);
  if (!rawTemplate) return null;
  const cleanedLines = rawTemplate.split(/\r?\n/).filter((l) => !l.trimStart().startsWith("#"));
  const body = cleanedLines.join("\n").trim();
  if (!body) return null;
  return { displayName: "git:commit.template", body };
}
function normalizePlaceholderToken(rawToken) {
  const token = rawToken.trim().toLowerCase();
  if (/^(?:emoji|gitmoji)$/.test(token)) return "<emoji>";
  if (/^(?:type|类型)$/.test(token)) return "<type>";
  if (/^(?:scope|模块|范围|module|optional\s+scope)$/.test(token)) return "<scope>";
  if (/^(?:ticket|issue|jira|task|id|单号|需求号|任务号|issue[_-]?id|ticket[_-]?id)$/.test(token)) {
    return "<ticket>";
  }
  if (/^(?:branch|分支)$/.test(token)) return "<branch>";
  if (/^(?:subject|description|summary|desc|title|msg|message|描述|说明|标题|摘要|简述|内容|简明(?:中文)?描述|提交说明|改动描述)$/.test(
    token
  )) {
    return "<subject>";
  }
  if (/[\/|]/.test(token)) {
    const parts = token.split(/\s*[\/|]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 && parts.every((p) => KNOWN_TYPE_SET.has(p))) {
      return "<type>";
    }
  }
  return null;
}
function extractInlineTypesFromToken(rawToken) {
  const trimmed = rawToken.trim();
  if (!/[\/|]/.test(trimmed)) return [];
  const parts = trimmed.split(/\s*[\/|]\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => KNOWN_TYPE_SET.has(p.toLowerCase()))) {
    return parts;
  }
  return [];
}
function normalizeTemplateLine(rawLine) {
  let line = rawLine.trim();
  if (!line || line.length > 90) return null;
  line = line.replace(/^[`"']+|[`"']+$/g, "").trim();
  if (!line || line.length > 90) return null;
  if (/[。！？]/.test(line) && !/^[【\[<]/.test(line)) return null;
  const inlineTypes = [];
  line = line.replace(/\[\s*(?:optional|可选)\s+(?:scope|模块|范围)\s*\]/gi, "(<scope>)").replace(/\(\s*(?:optional|可选)\s+(?:scope|模块|范围)\s*\)/gi, "(<scope>)").replace(/\[\s*\(\s*<?(?:scope|模块|范围)>?\s*\)\s*\]/gi, "(<scope>)").replace(/<(?:optional[ _-])?scope>\?/gi, "(<scope>)").replace(/\(scope\)\?/gi, "(<scope>)");
  line = line.replace(/<([^<>\n]{1,35})>|\{([^{}\n]{1,35})\}/g, (full, a, b) => {
    const inner = (a ?? b ?? "").trim();
    inlineTypes.push(...extractInlineTypesFromToken(inner));
    return normalizePlaceholderToken(inner) ?? full;
  });
  line = line.replace(/:(emoji|gitmoji):/gi, "<emoji>");
  line = line.replace(/【([^【】\n]{1,35})】/g, (full, inner) => {
    const trimmed = inner.trim();
    if (/^<[a-z]+>$/.test(trimmed)) return full;
    inlineTypes.push(...extractInlineTypesFromToken(trimmed));
    const norm = normalizePlaceholderToken(trimmed);
    return norm ? `\u3010${norm}\u3011` : full;
  });
  line = line.replace(/\[([^\[\]\n]{1,35})\]/g, (full, inner) => {
    const trimmed = inner.trim();
    if (/^<[a-z]+>$/.test(trimmed)) return full;
    inlineTypes.push(...extractInlineTypesFromToken(trimmed));
    const norm = normalizePlaceholderToken(trimmed);
    return norm ? `[${norm}]` : full;
  });
  line = line.replace(/(?<![<\w])(emoji|gitmoji)(?![>\w])/gi, "<emoji>").replace(/(?<![<\w])(type)(?![>\w])/gi, "<type>").replace(/(?<![<\w])(scope)(?![>\w])/gi, "<scope>").replace(/(?<![<\w])(ticket|issue_id|ticket_id)(?![>\w])/gi, "<ticket>").replace(
    /(?<![<\w])(subject|description|summary|desc|title|msg|message)(?![>\w])/gi,
    "<subject>"
  );
  if (/<(?:emoji|type|scope|ticket|branch|subject)>/.test(line)) {
    line = line.replace(
      /(?<!<)(简明(?:中文)?描述|提交说明|改动描述|描述|说明|标题|摘要|简述|内容)(?!>)/g,
      "<subject>"
    ).replace(/(?<!<)(类型)(?!>)/g, "<type>").replace(/(?<!<)(模块|范围)(?!>)/g, "<scope>").replace(/(?<!<)(需求号|任务号|单号)(?!>)/g, "<ticket>").replace(/(?<!<)(分支)(?!>)/g, "<branch>");
  }
  line = line.replace(/ {2,}/g, " ").trim();
  const hasSubject = line.includes("<subject>");
  const hasPrefixSlot = /<(?:type|scope|emoji|ticket|branch)>/.test(line);
  if (!hasSubject || !hasPrefixSlot) return null;
  if (/(?:例如|比如|譬如|\be\.g\.|\bi\.e\.|必填|选填|不能为空|说明如下)/i.test(line)) return null;
  if (/[,，、；]/.test(line)) return null;
  const strippedPlaceholders = line.replace(/<(?:emoji|type|scope|ticket|branch|subject)>/g, "");
  const proseWords = strippedPlaceholders.match(/[a-zA-Z]{3,}/g) ?? [];
  if (proseWords.length > 2) return null;
  const cjkChars = strippedPlaceholders.match(/[\u4e00-\u9fa5]/g) ?? [];
  if (cjkChars.length > 2) return null;
  return { template: line, inlineTypes };
}
function isStandardConventionalTemplate(template) {
  return template === "<type>(<scope>): <subject>" || template === "<type>: <subject>";
}
function isStandardGitmojiTemplate(template) {
  return template === "<emoji> <subject>";
}
function isStandardGitmojiConventionalTemplate(template) {
  return template === "<emoji> <type>(<scope>): <subject>" || template === "<emoji> <type>: <subject>";
}
function extractCandidateTemplate(focusedText, commitTemplateBody) {
  const candidates = [];
  if (commitTemplateBody) {
    const firstNonEmpty = commitTemplateBody.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length > 0);
    if (firstNonEmpty) {
      candidates.push({ line: firstNonEmpty, priority: 3 });
    }
  }
  const fencedRe = /```[^\n]*\r?\n([\s\S]*?)```/g;
  for (const match of focusedText.matchAll(fencedRe)) {
    const blockStart = match.index ?? 0;
    const prefixContext = focusedText.slice(Math.max(0, blockStart - 60), blockStart);
    if (/(?:不要|禁止|避免|错误|反例|instead\s+of|do\s+not|don't|bad|wrong)\s*[:：]?\s*$/i.test(prefixContext)) {
      continue;
    }
    const lines = match[1].split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("//"));
    if (lines.length > 0) {
      candidates.push({ line: lines[0], priority: 2 });
    }
  }
  const textLines = focusedText.split(/\r?\n/);
  for (const rawLine of textLines) {
    const trimmed = rawLine.trim().replace(/^[-*+]\s+/, "").replace(/^\d+\.\s+/, "");
    const labelMatch = trimmed.match(
      /^(?:commit\s*)?(?:格式|模板|format|template|header|首行(?:格式)?)\s*[:：]\s*(.+)$/i
    );
    if (labelMatch) {
      const idx = trimmed.indexOf(labelMatch[1]);
      const prefix = trimmed.slice(0, idx);
      if (!/(?:不要|禁止|不使用|不用|not\s+)/i.test(prefix)) {
        candidates.push({ line: labelMatch[1], priority: 4 });
      }
    }
    for (const span of trimmed.matchAll(/`([^`\n]{4,90})`/g)) {
      const spanStart = span.index ?? 0;
      const before = trimmed.slice(Math.max(0, spanStart - 18), spanStart);
      if (/(?:不要|禁止|不使用|不用|而非|instead\s+of|not\s+)$/i.test(before)) {
        continue;
      }
      candidates.push({ line: span[1], priority: 1 });
    }
    if (/^(?:[<【\[]|type\s*[:(])/i.test(trimmed)) {
      candidates.push({ line: trimmed, priority: 0 });
    }
  }
  let best = null;
  for (const cand of candidates) {
    const normalized = normalizeTemplateLine(cand.line);
    if (!normalized) continue;
    const isCustom = !isStandardConventionalTemplate(normalized.template) && !isStandardGitmojiTemplate(normalized.template) && !isStandardGitmojiConventionalTemplate(normalized.template);
    const score = cand.priority * 10 + (isCustom ? 3 : 0);
    if (!best || score > best.score) {
      best = {
        template: normalized.template,
        inlineTypes: normalized.inlineTypes,
        score
      };
    }
  }
  return best ? { template: best.template, inlineTypes: best.inlineTypes } : { inlineTypes: [] };
}
function extractAllowedTypes(focusedText, inlineTypes) {
  const found = /* @__PURE__ */ new Map();
  const addType = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (!KNOWN_TYPE_SET.has(lower)) return;
    if (!found.has(lower)) {
      found.set(lower, trimmed);
    }
  };
  for (const t of inlineTypes) {
    addType(t);
  }
  const lines = focusedText.split(/\r?\n/);
  for (const line of lines) {
    for (const m of line.matchAll(/`([a-zA-Z\u4e00-\u9fa5]{2,12})`/g)) {
      addType(m[1]);
    }
    const enumSegments = line.match(
      /(?:[a-zA-Z]{2,10}(?:\s*[\/|、,，]\s*[a-zA-Z]{2,10})+|[\u4e00-\u9fa5]{2}(?:\s*[\/|、]\s*[\u4e00-\u9fa5]{2})+)/g
    );
    if (enumSegments) {
      for (const seg of enumSegments) {
        const items = seg.split(/\s*[\/|、,，]\s*/).map((s) => s.trim());
        const matched = items.filter((it) => KNOWN_TYPE_SET.has(it.toLowerCase()));
        if (matched.length >= 2 && matched.length === items.length) {
          for (const it of matched) addType(it);
        }
      }
    }
    const bulletMatch = line.match(
      /^\s*(?:[-*+]|\|)\s*\*{0,2}[`【\[]?([a-zA-Z]{2,10}|[\u4e00-\u9fa5]{2,4})[`】\]]?\*{0,2}\s*(?:[:：\-–—|]|$)/
    );
    if (bulletMatch) {
      addType(bulletMatch[1]);
    }
  }
  const values = Array.from(found.values());
  return values.length >= 2 ? values : void 0;
}
function parseCommitFormat(focusedText, commitTemplateBody) {
  const { template, inlineTypes } = extractCandidateTemplate(focusedText, commitTemplateBody);
  const allowedTypes = extractAllowedTypes(focusedText, inlineTypes);
  const forbidScopeRe = /不需要\s*scope|省略\s*scope|禁止\s*scope|不带\s*scope|无需\s*scope|不写\s*scope|omit\s+scope|no\s+scope|without\s+scope|do\s+not\s+use\s+scope/i;
  const requireScopeRe = /必须[^\n]{0,8}scope|必填[^\n]{0,8}scope|必选[^\n]{0,8}scope|scope[^\n]{0,8}必填|scope[^\n]{0,8}必选|scope\s+is\s+required|always\s+include\s+scope|must\s+(?:include|have|specify)\s+(?:a\s+)?scope/i;
  const optionalScopeRe = /scope\s*(?:可选|可省略|非必填)|optional\s+scope/i;
  let scopeMode = "optional";
  if (forbidScopeRe.test(focusedText) || template && /<(?:type|emoji)>/.test(template) && !template.includes("<scope>")) {
    scopeMode = "forbidden";
  } else if (requireScopeRe.test(focusedText) || template && template.includes("<scope>") && !optionalScopeRe.test(focusedText) && (!template.includes("<type>") || /[\[【]<scope>[\]】]/.test(template))) {
    scopeMode = "required";
  }
  const singleLineRe = /单行|single[- ]?line|不要[^\n]{0,6}(?:body|正文)|不需要[^\n]{0,6}(?:body|正文)|仅[^\n]{0,4}一行|one[- ]?line|no\s+body/i;
  const bodyMode = singleLineRe.test(focusedText) ? "single-line" : "auto";
  let subjectMaxLength;
  const maxLenMatch = focusedText.match(
    /(?:首行|标题|subject|summary|description|描述|commit(?:\s+message)?)[^\n]{0,20}(?:不超过|最多|限制在?|<=|max(?:imum)?(?:\s+length)?|limit(?:\s+to)?)\s*(\d{2,3})\s*(?:个?字|字符|chars?|characters?)?/i
  ) ?? focusedText.match(
    /(?:不超过|最多|<=|max(?:imum)?|limit)\s*(\d{2,3})\s*(?:个?字|字符|chars?|characters?)/i
  );
  if (maxLenMatch) {
    const parsed = Number.parseInt(maxLenMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 20 && parsed <= 120) {
      subjectMaxLength = parsed;
    }
  }
  const lowercaseSubject = /首字母小写|lowercase\s+subject|subject[^\n]{0,12}lowercase|start\s+with\s+lowercase/i.test(
    focusedText
  );
  const requirePeriod = /必须[^\n]{0,6}句号|end\s+with\s+(?:a\s+)?period/i.test(focusedText);
  return {
    ...template ? { template } : {},
    ...allowedTypes ? { allowedTypes } : {},
    scopeMode,
    bodyMode,
    ...subjectMaxLength ? { subjectMaxLength } : {},
    ...lowercaseSubject ? { lowercaseSubject } : {},
    noTrailingPeriod: !requirePeriod
  };
}
var HISTORY_MERGE_SUBJECT_RE = /^Merge\s+(?:branch|pull request|remote-tracking branch|tag)\b/i;
var HISTORY_GITMOJI_CONVENTIONAL_RE = new RegExp("^(\\p{Extended_Pictographic}\\uFE0F?)\\s+([a-zA-Z]{2,12})(?:\\(([^)\\r\\n]{1,30})\\))?!?:\\s+(.+)$", "u");
var HISTORY_CONVENTIONAL_RE = /^([a-zA-Z]{2,12})(?:\(([^)\r\n]{1,30})\))?!?:\s+(.+)$/;
var HISTORY_GITMOJI_RE = new RegExp("^(\\p{Extended_Pictographic}\\uFE0F?)\\s+(.+)$", "u");
var HISTORY_BRACKET_EN_RE = /^\[([^\[\]\r\n]{1,20})\]\s+(.+)$/;
var HISTORY_BRACKET_ZH_RE = /^【([^【】\r\n]{1,20})】\s*(.+)$/;
var HISTORY_TICKET_TAG_RE = /^(?:[A-Z][A-Z0-9]{1,9}-\d+|#\d+)$/;
function stripHistoryBody(rawBody) {
  const cleanedLines = rawBody.split(/\r?\n/).filter((line) => !/^\s*Antigravity-Session:\s*/i.test(line));
  while (cleanedLines.length > 0 && !cleanedLines[0].trim()) cleanedLines.shift();
  while (cleanedLines.length > 0 && !cleanedLines[cleanedLines.length - 1].trim()) cleanedLines.pop();
  if (cleanedLines.length === 0) return "";
  const limitedLines = cleanedLines.slice(0, MAX_HISTORY_BODY_LINES);
  let text = limitedLines.join("\n").trim();
  const truncatedByLines = cleanedLines.length > MAX_HISTORY_BODY_LINES;
  if (text.length > MAX_HISTORY_BODY_CHARS) {
    text = `${text.slice(0, MAX_HISTORY_BODY_CHARS).trimEnd()}...`;
  } else if (truncatedByLines) {
    text = `${text}
...`;
  }
  return text;
}
function selectReferenceCommits(recentCommits) {
  const nonEmpty = recentCommits.map((entry) => ({
    subject: (entry.subject ?? "").trim(),
    body: stripHistoryBody(entry.body ?? ""),
    isMerge: (entry.parents?.length ?? 0) > 1 || HISTORY_MERGE_SUBJECT_RE.test((entry.subject ?? "").trim())
  })).filter((entry) => entry.subject.length > 0);
  const nonMerge = nonEmpty.filter((entry) => !entry.isMerge);
  const pool = nonMerge.length > 0 ? nonMerge : nonEmpty;
  return pool.slice(0, MAX_HISTORY_REFERENCE_COMMITS).map(({ subject, body }) => ({ subject, body }));
}
function formatReferenceCommits(samples) {
  const blocks = [];
  let totalChars = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const indentedBody = sample.body ? sample.body.split(/\r?\n/).map((line) => `   ${line}`).join("\n") : "";
    const block = indentedBody ? `${i + 1}. ${sample.subject}
${indentedBody}` : `${i + 1}. ${sample.subject}`;
    if (blocks.length > 0 && totalChars + block.length + 1 > MAX_HISTORY_EXCERPT_CHARS) {
      break;
    }
    blocks.push(block);
    totalChars += block.length + 1;
  }
  return { text: blocks.join("\n"), count: blocks.length };
}
function sortedByFrequency(values) {
  const counts = /* @__PURE__ */ new Map();
  for (const raw of values) {
    const key = raw.toLowerCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { label: raw, count: 1 });
    }
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count).map((item) => item.label);
}
function describeHistoryCommitRules(recentCommits) {
  const samples = selectReferenceCommits(recentCommits);
  if (samples.length === 0) {
    return {
      sourceFiles: [],
      source: "history",
      rawExcerpt: `\u5F53\u524D\u4ED3\u5E93\u6682\u65E0\u5386\u53F2\u63D0\u4EA4\u8BB0\u5F55\uFF0C\u56DE\u9000\u4F7F\u7528\u9ED8\u8BA4\u89C4\u5219\uFF1A${DEFAULT_COMMIT_RULES_TEXT}`,
      previewExcerpt: "",
      detectedStyle: "conventional",
      language: "auto",
      allowSessionTrailer: true,
      hints: ["\u5F53\u524D\u4ED3\u5E93\u6682\u65E0\u5386\u53F2\u63D0\u4EA4\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits \u89C4\u8303"],
      parsedFormat: {
        scopeMode: "optional",
        bodyMode: "auto",
        noTrailingPeriod: true
      }
    };
  }
  const classified = samples.map(({ subject }) => {
    const gitmojiConv = subject.match(HISTORY_GITMOJI_CONVENTIONAL_RE);
    if (gitmojiConv && (KNOWN_TYPE_SET.has(gitmojiConv[2].toLowerCase()) || Boolean(gitmojiConv[3]))) {
      return {
        kind: "gitmoji-conventional",
        tag: gitmojiConv[2],
        scope: gitmojiConv[3],
        subjectText: gitmojiConv[4].trim()
      };
    }
    const conv = subject.match(HISTORY_CONVENTIONAL_RE);
    if (conv && (KNOWN_TYPE_SET.has(conv[1].toLowerCase()) || Boolean(conv[2]))) {
      return {
        kind: "conventional",
        tag: conv[1],
        scope: conv[2],
        subjectText: conv[3].trim()
      };
    }
    const gitmoji = subject.match(HISTORY_GITMOJI_RE);
    if (gitmoji) {
      return {
        kind: "gitmoji",
        subjectText: gitmoji[2].trim()
      };
    }
    const bracketEn = subject.match(HISTORY_BRACKET_EN_RE);
    if (bracketEn) {
      return {
        kind: "bracket-en",
        tag: bracketEn[1].trim(),
        subjectText: bracketEn[2].trim()
      };
    }
    const bracketZh = subject.match(HISTORY_BRACKET_ZH_RE);
    if (bracketZh) {
      return {
        kind: "bracket-zh",
        tag: bracketZh[1].trim(),
        subjectText: bracketZh[2].trim()
      };
    }
    return { kind: "freeform", subjectText: subject };
  });
  const styleCounts = /* @__PURE__ */ new Map();
  for (const item of classified) {
    styleCounts.set(item.kind, (styleCounts.get(item.kind) ?? 0) + 1);
  }
  let dominant = "freeform";
  let bestCount = 0;
  for (const kind of ["gitmoji-conventional", "conventional", "gitmoji", "bracket-en", "bracket-zh"]) {
    const count = styleCounts.get(kind) ?? 0;
    if (count > bestCount) {
      bestCount = count;
      dominant = kind;
    }
  }
  const hasDominantPattern = bestCount > 0 && (samples.length === 1 || bestCount >= 2 && bestCount / samples.length >= 0.4);
  const winningKind = hasDominantPattern ? dominant : "freeform";
  const matched = classified.filter((item) => item.kind === winningKind);
  const zhCount = classified.filter((item) => /[\u4e00-\u9fa5]/.test(item.subjectText)).length;
  const enCount = classified.filter(
    (item) => !/[\u4e00-\u9fa5]/.test(item.subjectText) && /[a-zA-Z]/.test(item.subjectText)
  ).length;
  const language = zhCount / samples.length >= 0.5 ? "zh" : zhCount === 0 && enCount > 0 ? "en" : "auto";
  const withBodyCount = samples.filter((s) => s.body.length > 0).length;
  const bodyMode = samples.length >= 3 && withBodyCount === 0 ? "single-line" : "auto";
  const enSubjects = classified.map((item) => item.subjectText).filter((text) => /^[a-zA-Z]/.test(text));
  const lowercaseSubject = language === "en" && enSubjects.length >= 2 && enSubjects.every((text) => /^[a-z]/.test(text));
  let detectedStyle = "freeform";
  let template;
  let scopeMode = "optional";
  let allowedTypes;
  if (winningKind === "conventional" || winningKind === "gitmoji-conventional") {
    detectedStyle = winningKind;
    const withScope = matched.filter((item) => Boolean(item.scope)).length;
    const prefix = winningKind === "gitmoji-conventional" ? "<emoji> " : "";
    if (matched.length >= 2 && withScope === 0) {
      scopeMode = "forbidden";
      template = `${prefix}<type>: <subject>`;
    } else {
      scopeMode = "optional";
      template = `${prefix}<type>(<scope>): <subject>`;
    }
  } else if (winningKind === "gitmoji") {
    detectedStyle = "gitmoji";
    scopeMode = "forbidden";
    template = "<emoji> <subject>";
  } else if (winningKind === "bracket-en" || winningKind === "bracket-zh") {
    detectedStyle = "custom";
    const open = winningKind === "bracket-en" ? "[" : "\u3010";
    const close = winningKind === "bracket-en" ? "]" : "\u3011";
    const sep = winningKind === "bracket-en" ? " " : "";
    const tags = matched.map((item) => item.tag).filter((t) => Boolean(t));
    const allTickets = tags.length > 0 && tags.every((t) => HISTORY_TICKET_TAG_RE.test(t));
    const hasKnownTypeTag = tags.some((t) => KNOWN_TYPE_SET.has(t.toLowerCase()));
    if (allTickets) {
      scopeMode = "forbidden";
      template = `${open}<ticket>${close}${sep}<subject>`;
    } else if (hasKnownTypeTag) {
      scopeMode = "forbidden";
      template = `${open}<type>${close}${sep}<subject>`;
      const uniqueTypes = sortedByFrequency(tags.filter((t) => KNOWN_TYPE_SET.has(t.toLowerCase())));
      if (uniqueTypes.length >= 2) {
        allowedTypes = uniqueTypes;
      }
    } else {
      scopeMode = "required";
      template = `${open}<scope>${close}${sep}<subject>`;
    }
  } else {
    detectedStyle = "freeform";
    scopeMode = "forbidden";
  }
  const parsedFormat = {
    ...template ? { template } : {},
    ...allowedTypes ? { allowedTypes } : {},
    scopeMode,
    bodyMode,
    ...lowercaseSubject ? { lowercaseSubject } : {},
    noTrailingPeriod: true
  };
  const { text: formattedSamples, count: usedCount } = formatReferenceCommits(samples);
  const rawExcerpt = [
    `\u53C2\u8003\u5F53\u524D\u4ED3\u5E93\u6700\u8FD1 ${usedCount} \u6761\u5386\u53F2\u63D0\u4EA4\u7684\u683C\u5F0F\u3001\u524D\u7F00/\u6807\u7B7E\u3001\u8BED\u8A00\u3001\u5355\u884C/\u591A\u884C\u6392\u7248\u4E0E\u9897\u7C92\u5EA6\u751F\u6210\u63D0\u4EA4\u4FE1\u606F\uFF08\u4E0D\u8981\u590D\u5236\u5386\u53F2\u63D0\u4EA4\u7684\u65E7\u5185\u5BB9\u6216 Antigravity-Session \u6EAF\u6E90\u6807\u8BB0\uFF09\uFF1A`,
    "",
    formattedSamples
  ].join("\n");
  const previewExcerpt = formattedSamples;
  const hints = [`\u53C2\u8003\u6700\u8FD1 ${usedCount} \u6761\u5386\u53F2\u63D0\u4EA4`];
  if (parsedFormat.template) {
    hints.push(`\u63A8\u6D4B\u6A21\u677F\uFF1A${parsedFormat.template}`);
  } else if (detectedStyle === "freeform") {
    hints.push("\u98CE\u683C\uFF1A\u81EA\u7531\u683C\u5F0F");
  }
  if (allowedTypes && allowedTypes.length > 0) {
    hints.push(`\u5E38\u89C1\u6807\u7B7E\uFF1A${allowedTypes.slice(0, 5).join("/")}`);
  }
  if (bodyMode === "single-line") {
    hints.push("\u4EC5\u5355\u884C");
  }
  if (language === "zh") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1A\u7B80\u4F53\u4E2D\u6587");
  } else if (language === "en") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1AEnglish");
  }
  return {
    sourceFiles: [],
    source: "history",
    rawExcerpt,
    previewExcerpt,
    detectedStyle,
    language,
    allowSessionTrailer: true,
    hints,
    parsedFormat
  };
}
function resolveCommitRules(repoRoot, targetFiles, prefs, recentCommits) {
  const source = getCommitRuleSource(prefs);
  const custom2 = prefs.customCommitRules?.trim();
  if (source === "global" && custom2) {
    return describeCommitRules({
      sourceFiles: [],
      combined: custom2,
      focusedText: custom2,
      previewExcerpt: custom2,
      source: "global"
    });
  }
  if (source === "project" && repoRoot) return discoverCommitRules(repoRoot, targetFiles);
  if (source === "history") return describeHistoryCommitRules(recentCommits ?? []);
  return describeCommitRules({
    sourceFiles: [],
    combined: DEFAULT_COMMIT_RULES_TEXT,
    focusedText: DEFAULT_COMMIT_RULES_TEXT,
    previewExcerpt: DEFAULT_COMMIT_RULES_TEXT,
    source: "default"
  });
}
function discoverCommitRules(repoRoot, targetFiles = []) {
  const realRoot = fs5.existsSync(repoRoot) ? fs5.realpathSync(repoRoot) : path5.resolve(repoRoot);
  const candidateDirs = [];
  const seenDirs = /* @__PURE__ */ new Set();
  const addAncestorDirs = (startDir) => {
    let cur = path5.resolve(startDir);
    while (true) {
      if (!seenDirs.has(cur)) {
        seenDirs.add(cur);
        candidateDirs.push(cur);
      }
      if (cur === realRoot) break;
      const parent = path5.dirname(cur);
      if (parent === cur || !parent.startsWith(realRoot)) break;
      cur = parent;
    }
  };
  if (targetFiles.length > 0) {
    for (const f of targetFiles) {
      const abs = path5.isAbsolute(f) ? path5.resolve(f) : path5.resolve(realRoot, f);
      addAncestorDirs(path5.dirname(abs));
    }
  }
  addAncestorDirs(realRoot);
  const orderedDirs = candidateDirs.reverse();
  const sourceFiles = [];
  const excerptChunks = [];
  const previewChunks = [];
  const focusedChunks = [];
  const seenFiles = /* @__PURE__ */ new Set();
  const collectFile = (absPath, opts = {}) => {
    if (seenFiles.has(absPath)) return;
    const content = readIfFile(absPath);
    if (!content) return;
    if (opts.requireCommitKeyword && !COMMIT_FOCUS_RE.test(content)) {
      return;
    }
    seenFiles.add(absPath);
    const rel = path5.relative(realRoot, absPath).replace(/\\/g, "/") || path5.basename(absPath);
    sourceFiles.push(rel);
    const extracted = extractRelevantRuleText(content);
    if (extracted) {
      excerptChunks.push(`### [${rel}]
${extracted}`);
    }
    const preview = extractCommitPreview(content);
    if (preview) {
      previewChunks.push(`### [${rel}]
${preview}`);
    }
    const focused = extractMarkdownSections(content, COMMIT_FOCUS_RE);
    if (focused) {
      focusedChunks.push(focused);
    }
  };
  for (const dir of orderedDirs) {
    for (const fileName of RULE_FILE_NAMES) {
      collectFile(path5.join(dir, fileName));
    }
    for (const { parts, exts } of RULE_SUBDIRS) {
      const rulesDir = path5.join(dir, ...parts);
      try {
        if (fs5.existsSync(rulesDir) && fs5.statSync(rulesDir).isDirectory()) {
          const files = fs5.readdirSync(rulesDir).filter((name) => exts.some((ext) => name.endsWith(ext))).sort();
          for (const name of files) {
            collectFile(path5.join(rulesDir, name));
          }
        }
      } catch {
      }
    }
  }
  collectFile(path5.join(realRoot, ".cursorrules"));
  collectFile(path5.join(realRoot, ".github", "COMMIT_CONVENTION.md"));
  collectFile(path5.join(realRoot, "CONTRIBUTING.md"), { requireCommitKeyword: true });
  const gitTemplate = readGitCommitTemplateSync(realRoot);
  if (gitTemplate) {
    sourceFiles.push(gitTemplate.displayName);
    const templateExcerpt = `### [${gitTemplate.displayName}]
${gitTemplate.body}`;
    excerptChunks.push(templateExcerpt);
    previewChunks.push(templateExcerpt);
  }
  const combined = excerptChunks.join("\n\n").slice(0, MAX_RULE_EXCERPT_CHARS);
  const focusedText = focusedChunks.length > 0 ? focusedChunks.join("\n\n") : combined;
  return describeCommitRules({
    sourceFiles,
    combined,
    focusedText,
    previewExcerpt: previewChunks.join("\n\n").slice(0, MAX_RULE_EXCERPT_CHARS),
    templateBody: gitTemplate?.body,
    source: "project"
  });
}
function describeCommitRules({
  sourceFiles,
  combined,
  focusedText,
  previewExcerpt,
  templateBody,
  source
}) {
  const isCustom = source === "global";
  const parsedFormat = parseCommitFormat(focusedText, templateBody);
  const hasGitmoji = /gitmoji|✨|🐛|📝|♻️|🔧/i.test(focusedText) || Boolean(parsedFormat.template?.includes("<emoji>"));
  const hasConventional = /conventional\s*commits?|feat\s*[:/(]|fix\s*[:/(]|type\(scope\)|<type>|<scope>/i.test(focusedText) || !isCustom && sourceFiles.length === 0;
  let detectedStyle = "conventional";
  const tpl = parsedFormat.template;
  if (tpl && !isStandardConventionalTemplate(tpl) && !isStandardGitmojiTemplate(tpl) && !isStandardGitmojiConventionalTemplate(tpl)) {
    detectedStyle = "custom";
  } else if (tpl && isStandardGitmojiConventionalTemplate(tpl) || hasGitmoji && /conventional/i.test(focusedText) && /<type>|type\(scope\)|feat\s*[:/(]/i.test(focusedText)) {
    detectedStyle = "gitmoji-conventional";
  } else if (hasGitmoji && !/conventional/i.test(focusedText)) {
    detectedStyle = "gitmoji";
  } else if (/freeform|自由格式|不强制.*conventional/i.test(focusedText)) {
    detectedStyle = "freeform";
  } else if (!hasConventional && (isCustom || sourceFiles.length > 0) && /commit/i.test(focusedText)) {
    detectedStyle = "freeform";
  }
  const detectLanguage = (text) => {
    if (/中文|简体中文|Chinese|zh-CN/i.test(text) && !/commit.*english|英文.*commit|always.*english|must\s+be\s+english/i.test(text)) {
      return "zh";
    }
    if (/commit.*english|in\s+english|英文.*提交|使用英文|用英文|must\s+be\s+english|english\s+only/i.test(text)) {
      return "en";
    }
    return "auto";
  };
  let language = detectLanguage(focusedText);
  if (language === "auto" && focusedText !== combined) {
    language = detectLanguage(combined);
  }
  const forbidTrailer = /no\s+trailer|禁止.*trailer|do\s+not\s+add.*Antigravity-Session/i.test(combined) || isCustom && /(?:禁止|不要|不附带|不添加|禁用)\s*(?:添加|附带)?\s*(?:溯源标记|Antigravity-Session)/i.test(combined);
  const hints = [];
  if (isCustom) {
    hints.push("\u4F7F\u7528\u5168\u5C40\u63D0\u4EA4\u89C4\u5219");
  } else if (source === "default") {
    hints.push("\u4F7F\u7528\u9ED8\u8BA4\u63D0\u4EA4\u89C4\u5219");
  } else if (sourceFiles.length === 0) {
    hints.push("\u9879\u76EE\u672A\u53D1\u73B0\u63D0\u4EA4\u89C4\u8303\u6587\u4EF6\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits \u89C4\u8303");
  } else {
    hints.push(`\u5DF2\u8BFB\u53D6\u89C4\u5219\u6587\u4EF6\uFF1A${sourceFiles.join(", ")}`);
  }
  if (parsedFormat.template) {
    hints.push(`\u6A21\u677F\uFF1A${parsedFormat.template}`);
  } else if (detectedStyle === "conventional") {
    hints.push("\u683C\u5F0F\uFF1Atype(scope): subject");
  } else if (detectedStyle === "gitmoji-conventional") {
    hints.push("\u683C\u5F0F\uFF1Aemoji type(scope): subject");
  } else if (detectedStyle === "gitmoji") {
    hints.push("\u683C\u5F0F\uFF1A\u652F\u6301 Gitmoji \u524D\u7F00");
  }
  if (parsedFormat.allowedTypes && parsedFormat.allowedTypes.length > 0) {
    const preview = parsedFormat.allowedTypes.slice(0, 5).join("/");
    const suffix = parsedFormat.allowedTypes.length > 5 ? "..." : "";
    hints.push(`\u7C7B\u578B(${parsedFormat.allowedTypes.length})\uFF1A${preview}${suffix}`);
  }
  if (parsedFormat.scopeMode === "forbidden") {
    hints.push("Scope\uFF1A\u65E0");
  } else if (parsedFormat.scopeMode === "required") {
    hints.push("Scope\uFF1A\u5FC5\u586B");
  }
  if (parsedFormat.bodyMode === "single-line") {
    hints.push("\u4EC5\u5355\u884C");
  }
  if (parsedFormat.subjectMaxLength) {
    hints.push(`\u9996\u884C \u2264 ${parsedFormat.subjectMaxLength} \u5B57`);
  }
  if (language === "zh") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1A\u7B80\u4F53\u4E2D\u6587");
  } else if (language === "en") {
    hints.push("\u8BED\u8A00\u504F\u597D\uFF1AEnglish");
  }
  return {
    sourceFiles,
    source,
    rawExcerpt: combined,
    previewExcerpt,
    detectedStyle,
    language,
    allowSessionTrailer: !forbidTrailer,
    hints,
    parsedFormat
  };
}
function inferConventionalType(files, sessionContext) {
  const ctxText = `${sessionContext?.title ?? ""} ${sessionContext?.userInput ?? ""}`.trim();
  if (ctxText) {
    if (/\b(fix|bug|hotfix|patch|repair|resolve|crash|error)\b|修复|解决|修正|bug|崩溃|报错|故障|异常/i.test(ctxText)) {
      return "fix";
    }
    if (/\b(perf|optimize|optimization|speed|latency)\b|性能|优化|提速|加速/i.test(ctxText)) {
      return "perf";
    }
    if (/\b(revert|rollback)\b|回滚|撤销提交/i.test(ctxText)) {
      return "revert";
    }
    if (/\b(test|spec|vitest|jest)\b|测试|单测|用例/i.test(ctxText)) {
      return "test";
    }
    if (/\b(docs?|readme|changelog)\b|文档|说明/i.test(ctxText)) {
      return "docs";
    }
    if (/\b(style|lint|format|prettier|eslint)\b|样式|排版/i.test(ctxText)) {
      return "style";
    }
    if (/\b(refactor|cleanup|simplify|restructure)\b|重构|整理|抽离|简化/i.test(ctxText)) {
      return "refactor";
    }
    if (/\b(build|bundle|compile|deps)\b|构建|打包|依赖/i.test(ctxText)) {
      return "build";
    }
  }
  if (files.length === 0) return "chore";
  const paths = files.map((f) => f.path.toLowerCase());
  if (paths.every((p) => p.endsWith(".md") || p.startsWith("docs/") || p.includes("/docs/"))) {
    return "docs";
  }
  if (paths.every(
    (p) => p.startsWith("test/") || p.startsWith("tests/") || p.includes(".test.") || p.includes(".spec.")
  )) {
    return "test";
  }
  if (paths.every((p) => p.endsWith(".css") || p.endsWith(".scss") || p.endsWith(".less"))) {
    return "style";
  }
  if (paths.every((p) => p.startsWith(".github/workflows/"))) {
    return "ci";
  }
  if (paths.every(
    (p) => p === "package.json" || p === "package-lock.json" || p.endsWith(".config.ts") || p.endsWith(".config.js") || p.startsWith(".github/") || p === ".gitignore"
  )) {
    return "chore";
  }
  if (ctxText && /\b(feat|feature|add|implement|support|create|introduce|upgrade)\b|新增|添加|支持|实现|开发|升级|接入|增加/i.test(
    ctxText
  )) {
    return "feat";
  }
  const hasNewSource = files.some((f) => f.untracked || f.indexStatus === "A");
  if (hasNewSource) return "feat";
  return "refactor";
}
function mapTypeToAllowed(stdType, allowedTypes) {
  if (!allowedTypes || allowedTypes.length === 0) return stdType;
  const exact = allowedTypes.find((t) => t.toLowerCase() === stdType.toLowerCase());
  if (exact) return exact;
  const candidates = TYPE_SYNONYMS[stdType] ?? [];
  for (const syn of candidates) {
    const matched = allowedTypes.find((t) => t.toLowerCase() === syn.toLowerCase());
    if (matched) return matched;
  }
  return allowedTypes[0];
}
function extractScopeSlug(filePath) {
  const parts = filePath.split("/");
  if (parts.length <= 1) return "";
  if (parts[0] === "Assets" && parts[1] === "Scripts" && parts.length >= 4) {
    return parts[2];
  }
  if ((parts[0] === "src" || parts[0] === "packages" || parts[0] === "apps") && parts.length >= 3) {
    return parts[1];
  }
  return parts[0];
}
function inferScope(files, scopeMode = "optional") {
  if (scopeMode === "forbidden") return void 0;
  if (files.length === 0) return scopeMode === "required" ? "core" : void 0;
  const validRe = /^[a-zA-Z0-9_-]+$/;
  const counts = /* @__PURE__ */ new Map();
  for (const f of files) {
    const slug = extractScopeSlug(f.path);
    if (slug && slug.length <= 20 && validRe.test(slug)) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }
  const unique = Array.from(counts.keys());
  if (unique.length === 1) {
    return unique[0];
  }
  if (scopeMode === "required") {
    if (unique.length > 1) {
      let best = unique[0];
      let bestCount = 0;
      for (const [slug, count] of counts.entries()) {
        if (count > bestCount) {
          best = slug;
          bestCount = count;
        }
      }
      return best;
    }
    const base = path5.basename(files[0].path, path5.extname(files[0].path));
    if (base && base.length <= 20 && validRe.test(base)) {
      return base.toLowerCase();
    }
    return "core";
  }
  return void 0;
}
function extractTicketFromBranch(branch) {
  if (!branch) return void 0;
  const jiraMatch = branch.match(/([A-Z][A-Z0-9]{1,9}-\d+)/);
  if (jiraMatch) return jiraMatch[1];
  const prefixedNum = branch.match(/(?:issue|ticket|bug|task)[-_/#]?(\d{1,7})/i);
  if (prefixedNum) return `#${prefixedNum[1]}`;
  const hashNum = branch.match(/#(\d{1,7})/);
  if (hashNum) return `#${hashNum[1]}`;
  return void 0;
}
function renderCommitHeader(template, vars) {
  let out = template;
  if (!vars.scope) {
    out = out.replace(/\(<scope>\)/g, "").replace(/\[<scope>\]\s*/g, "").replace(/【<scope>】\s*/g, "").replace(/<scope>/g, "");
  } else {
    out = out.replace(/<scope>/g, vars.scope);
  }
  out = out.replace(/<emoji>/g, vars.emoji).replace(/<type>/g, vars.type).replace(/<ticket>/g, vars.ticket || "TICKET").replace(/<branch>/g, vars.branch || "main").replace(/<subject>/g, vars.subject);
  return out.replace(/ {2,}/g, " ").trim();
}
function generateRuleBasedDraft(files, ruleInfo, sessionContext) {
  const parsedFormat = ruleInfo.parsedFormat ?? {
    scopeMode: "optional",
    bodyMode: "auto",
    noTrailingPeriod: true
  };
  const stdType = inferConventionalType(files, sessionContext);
  const renderedType = mapTypeToAllowed(stdType, parsedFormat.allowedTypes);
  const scope = inferScope(files, parsedFormat.scopeMode);
  const ticket = extractTicketFromBranch(sessionContext?.branch);
  const emoji2 = EMOJI_MAP[stdType] ?? "\u2728";
  const useZh = ruleInfo.language === "zh" || ruleInfo.language === "auto" && Boolean(sessionContext?.title && /[\u4e00-\u9fa5]/.test(sessionContext.title));
  let subjectText = "";
  const rawContext = (sessionContext?.title || sessionContext?.userInput || "").trim();
  if (rawContext && !rawContext.startsWith("\u4F1A\u8BDD ")) {
    subjectText = rawContext.replace(/\s+/g, " ").slice(0, 72);
  } else if (files.length === 1) {
    const base = path5.basename(files[0].path);
    if (useZh) {
      subjectText = files[0].untracked || files[0].indexStatus === "A" ? `\u65B0\u589E ${base}` : `\u66F4\u65B0 ${base}`;
    } else {
      subjectText = files[0].untracked || files[0].indexStatus === "A" ? `add ${base}` : `update ${base}`;
    }
  } else if (files.length > 1) {
    const preview = files.slice(0, 2).map((f) => path5.basename(f.path)).join(", ");
    if (useZh) {
      subjectText = `\u66F4\u65B0 ${preview} \u7B49 ${files.length} \u4E2A\u6587\u4EF6`;
    } else {
      subjectText = `update ${preview} (${files.length} files)`;
    }
  } else {
    subjectText = useZh ? "\u66F4\u65B0\u9879\u76EE\u53D8\u66F4" : "update project changes";
  }
  if (parsedFormat.noTrailingPeriod !== false) {
    subjectText = subjectText.replace(/[.。;；]+$/g, "").trim();
  }
  if (parsedFormat.lowercaseSubject) {
    subjectText = subjectText.replace(/^[A-Z](?=[a-z\s])/, (c) => c.toLowerCase());
  }
  const effectiveTemplate = parsedFormat.template ?? (ruleInfo.detectedStyle === "conventional" ? "<type>(<scope>): <subject>" : ruleInfo.detectedStyle === "gitmoji-conventional" ? "<emoji> <type>(<scope>): <subject>" : ruleInfo.detectedStyle === "gitmoji" ? "<emoji> <subject>" : "<subject>");
  const vars = {
    emoji: emoji2,
    type: renderedType,
    scope,
    ticket,
    branch: sessionContext?.branch,
    subject: subjectText
  };
  let header = renderCommitHeader(effectiveTemplate, vars);
  if (parsedFormat.subjectMaxLength && header.length > parsedFormat.subjectMaxLength) {
    const oneCharLen = renderCommitHeader(effectiveTemplate, { ...vars, subject: "X" }).length;
    const prefixLen = Math.max(0, oneCharLen - 1);
    const avail = Math.max(4, parsedFormat.subjectMaxLength - prefixLen);
    const trimmedSubject = avail > 6 && subjectText.length > avail ? `${subjectText.slice(0, avail - 3).trimEnd()}...` : subjectText.slice(0, avail).trimEnd();
    header = renderCommitHeader(effectiveTemplate, { ...vars, subject: trimmedSubject });
  }
  if (parsedFormat.bodyMode === "single-line" || files.length <= 1) {
    return header;
  }
  const bulletHeader = useZh ? "\u53D8\u66F4\u6587\u4EF6\uFF1A" : "Changed files:";
  const bullets = files.slice(0, 8).map((f) => `- ${f.path}`).join("\n");
  const moreLine = files.length > 8 ? `
- ... (+${files.length - 8})` : "";
  return `${header}

${bulletHeader}
${bullets}${moreLine}`;
}

// src/server/openai.ts
function normalizeApiUrl(raw) {
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url || url.username || url.password || url.search || url.hash) {
    throw new Error("\u8BF7\u586B\u5199\u6709\u6548\u7684 API \u5730\u5740\uFF0C\u5730\u5740\u4E2D\u4E0D\u8981\u5305\u542B\u51ED\u636E\u3001\u67E5\u8BE2\u53C2\u6570\u6216\u7247\u6BB5\u3002");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error("\u8FDC\u7A0B API \u8BF7\u4F7F\u7528 HTTPS\u3002\u672C\u673A\u670D\u52A1\u53EF\u4F7F\u7528 http://localhost \u6216 http://127.0.0.1\u3002");
  }
  return url.origin + url.pathname.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
}
async function chatCompletion(config2, prompt, timeoutMs = 4e4) {
  const baseUrl = normalizeApiUrl(config2.baseUrl);
  if (!config2.model.trim()) throw new Error("\u8BF7\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002");
  const res = await fetch(baseUrl + "/chat/completions", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...config2.apiKey ? { Authorization: "Bearer " + config2.apiKey } : {}
    },
    body: JSON.stringify({ model: config2.model, messages: [{ role: "user", content: prompt }], stream: false }),
    signal: AbortSignal.timeout(timeoutMs)
  }).catch((err) => {
    throw new Error(err?.name === "TimeoutError" ? "API \u8BF7\u6C42\u8D85\u65F6" : "API \u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5730\u5740\u548C\u7F51\u7EDC");
  });
  if (!res.ok) {
    await res.body?.cancel();
    const hint = [401, 403].includes(res.status) ? "\u8BF7\u68C0\u67E5\u5BC6\u94A5\u548C\u6743\u9650" : res.status === 429 ? "\u8BF7\u68C0\u67E5\u914D\u989D\u6216\u7A0D\u540E\u91CD\u8BD5" : "\u8BF7\u68C0\u67E5\u5730\u5740\u548C\u6A21\u578B\u540D\u79F0";
    throw new Error(`API \u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${res.status}\uFF09\uFF0C${hint}`);
  }
  const data = await res.json().catch(() => null);
  const choice = data?.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== "stop" || choice?.message?.refusal || typeof choice?.message?.content !== "string" || !choice.message.content.trim()) {
    throw new Error("API \u672A\u8FD4\u56DE\u5B8C\u6574\u7684 Chat Completions \u6587\u672C");
  }
  return choice.message.content;
}

// src/server/ai-draft.ts
import { execFile as execFile3 } from "node:child_process";
import fs6 from "node:fs";
import os5 from "node:os";
import path6 from "node:path";
import { promisify as promisify3 } from "node:util";

// src/server/conversation.ts
function unwrapConversation(response) {
  return response.conversation ?? response;
}
var cache = /* @__PURE__ */ new Map();
async function fetchConversationInfo(conversationId) {
  if (!conversationId || conversationId === "unassigned") return {};
  const cached2 = cache.get(conversationId);
  if (cached2 && cached2.expiresAt > Date.now()) return cached2;
  const address = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (!address || !csrfToken) return {};
  try {
    const res = await fetch(
      `http://${address}/product.v1.ConversationService/GetConversation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify({ conversationId }),
        signal: AbortSignal.timeout(800)
      }
    );
    if (!res.ok) return {};
    const json = await res.json();
    const conv = unwrapConversation(json);
    if (conv.id && conv.id !== conversationId) return {};
    const info = {
      title: conv.annotations?.title?.trim() || conv.state?.summary?.trim() || void 0,
      projectId: conv.metadata?.projectId?.trim()
    };
    cache.set(conversationId, { ...info, expiresAt: Date.now() + 3e4 });
    return info;
  } catch {
    return {};
  }
}
async function fetchConversationTitle(conversationId) {
  return (await fetchConversationInfo(conversationId)).title;
}

// src/server/ai-draft.ts
var DEFAULT_POLL_INTERVAL_MS = 350;
var DEFAULT_MAX_WAIT_MS = 45e3;
var DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function cleanModelCommitOutput(raw) {
  let text = raw.trim();
  if (!text) return "";
  text = text.replace(/^(?:commit\s*message\s*[:：]\s*\r?\n+)/i, "").trim();
  const fenceMatch = text.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }
  return text;
}
function buildCommitPrompt(req) {
  const filePreview = req.files.length > 0 ? req.files.slice(0, 40).join(", ") + (req.files.length > 40 ? ` ...(+${req.files.length - 40})` : "") : "(\u5168\u90E8\u5DF2\u6682\u5B58\u6216\u5DE5\u4F5C\u533A\u66F4\u6539)";
  const ruleText = req.commitRules.rawExcerpt.trim() ? req.commitRules.rawExcerpt.trim() : "\u672A\u53D1\u73B0\u9879\u76EE AGENTS.md\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits\uFF08\u683C\u5F0F\uFF1A<type>(<scope>): <subject>\uFF09\u4E0E\u7B80\u4F53\u4E2D\u6587\u63CF\u8FF0\u3002";
  return [
    "\u8BF7\u6839\u636E\u4EE5\u4E0B\u4ED3\u5E93\u4FE1\u606F\u4E0E Git Diff\uFF0C\u751F\u6210\u4E00\u6761\u9AD8\u8D28\u91CF\u7684 Git Commit Message\u3002",
    "\u8981\u6C42\uFF1A",
    req.commitRules.source === "history" ? "1. \u4E25\u683C\u53C2\u8003\u4E0B\u65B9\u63D0\u4F9B\u7684\u5386\u53F2\u63D0\u4EA4\u8BB0\u5F55\uFF0C\u6A21\u4EFF\u5176\u683C\u5F0F\uFF08\u524D\u7F00\u3001\u6807\u7B7E/type\u3001scope\u3001emoji\u3001\u5927\u5C0F\u5199\u3001\u8BED\u8A00\u3001\u5355\u884C/\u591A\u884C\u7ED3\u6784\u4E0E\u98CE\u683C\uFF09\u751F\u6210\u672C\u6B21\u63D0\u4EA4\u4FE1\u606F\u3002" : "1. \u4E25\u683C\u9075\u5B88\u4E0B\u65B9\u63D0\u4F9B\u7684\u9879\u76EE\u89C4\u8303\uFF08\u683C\u5F0F\u3001type\u3001scope\u3001\u8BED\u8A00\u3001\u957F\u5EA6\u8981\u6C42\uFF09\u3002",
    req.commitRules.source === "global" ? "2. \u5168\u5C40\u89C4\u5219\u51B3\u5B9A\u63D0\u4EA4\u4FE1\u606F\u7684\u683C\u5F0F\u3002\u672A\u6307\u5B9A\u683C\u5F0F\u7EC6\u8282\u65F6\uFF0C\u9996\u884C\u7B80\u6D01\u6982\u62EC\u6838\u5FC3\u6539\u52A8\u3002" : req.commitRules.source === "history" ? "2. \u4E0E\u5386\u53F2\u63D0\u4EA4\u4FDD\u6301\u4E00\u81F4\u7684\u8BE6\u7565\u7A0B\u5EA6\u4E0E\u6392\u7248\u7ED3\u6784\uFF1B\u82E5\u5386\u53F2\u63D0\u4EA4\u591A\u4E3A\u5355\u884C\u5219\u4EC5\u8F93\u51FA\u5355\u884C\uFF0C\u4E0D\u8981\u7167\u6284\u5386\u53F2\u63D0\u4EA4\u4E2D\u7684\u65E7\u5185\u5BB9\u6216 Antigravity-Session \u6807\u8BB0\u3002" : "2. \u9996\u884C\u7B80\u6D01\u51C6\u786E\u6982\u62EC\u6838\u5FC3\u6539\u52A8\uFF1B\u82E5\u6539\u52A8\u8F83\u591A\uFF0C\u7A7A\u4E00\u884C\u540E\u7528 `- ` \u5217\u51FA 2~4 \u6761\u5173\u952E\u53D8\u66F4\u70B9\u3002",
    "3. \u4E0D\u8981\u8C03\u7528\u4EFB\u4F55\u5DE5\u5177\uFF0C\u4E0D\u8981\u8BFB\u53D6\u989D\u5916\u6587\u4EF6\uFF0C\u4E0D\u8981\u8F93\u51FA\u4EFB\u4F55\u89E3\u91CA\u6216 Markdown \u4EE3\u7801\u5757\u56F4\u680F\uFF0C\u76F4\u63A5\u8F93\u51FA\u6700\u7EC8 commit message \u7EAF\u6587\u672C\u3002",
    "",
    `\u4ED3\u5E93\uFF1A${path6.basename(req.repoRoot)} (\u5206\u652F\uFF1A${req.branch})`,
    ...req.sessionTitle ? [`\u5173\u8054\u4EFB\u52A1/\u4F1A\u8BDD\uFF1A${req.sessionTitle}`] : [],
    `\u76EE\u6807\u6587\u4EF6 (${req.files.length})\uFF1A${filePreview}`,
    "",
    req.commitRules.source === "history" ? "## \u53C2\u8003\u7684\u5386\u53F2\u63D0\u4EA4" : "## \u751F\u6548\u7684\u63D0\u4EA4\u89C4\u5219",
    ruleText,
    "",
    "## Git Diff",
    req.diff || "(\u65E0\u6587\u672C diff)"
  ].join("\n");
}
function readTranscriptContent(appDataDir, conversationId) {
  const logsDir = path6.join(appDataDir, "brain", conversationId, ".system_generated", "logs");
  const compactPath = path6.join(logsDir, "transcript.jsonl");
  const fullPath = path6.join(logsDir, "transcript_full.jsonl");
  if (!fs6.existsSync(compactPath)) {
    return null;
  }
  const lines = fs6.readFileSync(compactPath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0);
  let targetRow = null;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    try {
      const row = JSON.parse(lines[i]);
      if (row.source === "MODEL" && typeof row.content === "string" && row.content.trim()) {
        targetRow = row;
        break;
      }
    } catch {
    }
  }
  if (!targetRow) return null;
  if (Array.isArray(targetRow.truncated_fields) && targetRow.truncated_fields.includes("content") && typeof targetRow.step_index === "number" && fs6.existsSync(fullPath)) {
    const fullLines = fs6.readFileSync(fullPath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (let i = fullLines.length - 1; i >= 0; i -= 1) {
      try {
        const fullRow = JSON.parse(fullLines[i]);
        if (fullRow.step_index === targetRow.step_index && typeof fullRow.content === "string") {
          return fullRow.content;
        }
      } catch {
      }
    }
  }
  return targetRow.content ?? null;
}
async function callConversationService(address, csrfToken, method, body, timeoutMs = 5e3) {
  const res = await fetch(`http://${address}/product.v1.ConversationService/${method}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
      "x-antigravity-csrf-token": csrfToken
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ConversationService/${method} HTTP ${res.status}: ${errText}`);
  }
  return await res.json();
}
async function generateViaAntigravityLs(prompt, deps) {
  const address = (deps.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS)?.trim();
  const csrfToken = (deps.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN)?.trim();
  if (!address || !csrfToken) return null;
  const appDataDir = deps.appDataDir ?? process.env.ANTIGRAVITY_APP_DATA_DIR ?? path6.join(os5.homedir(), ".gemini", "antigravity");
  const pollInterval = deps.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const maxWait = deps.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  let conversationId;
  try {
    const created = await callConversationService(
      address,
      csrfToken,
      "CreateConversation",
      {
        title: "[agy-git] commit draft",
        model: "flash_lite",
        tags: ["agy-git-internal"],
        prompt: [{ text: prompt }]
      },
      8e3
    );
    conversationId = unwrapConversation(created).id;
    if (!conversationId) {
      throw new Error("CreateConversation \u672A\u8FD4\u56DE conversation.id");
    }
    const deadline = Date.now() + maxWait;
    let idleSince;
    while (Date.now() < deadline) {
      await sleep(pollInterval);
      const stateRes = await callConversationService(
        address,
        csrfToken,
        "GetConversation",
        { conversationId },
        3e3
      );
      const conv = unwrapConversation(stateRes);
      if (conv.id && conv.id !== conversationId) throw new Error("\u540E\u53F0\u4F1A\u8BDD ID \u4E0D\u5339\u914D");
      const runState = conv.state?.runState;
      if (runState === "RUN_STATE_RUNNING") {
        idleSince = void 0;
        continue;
      }
      if (runState === "RUN_STATE_CANCELLING") throw new Error("\u540E\u53F0\u751F\u6210\u5DF2\u53D6\u6D88");
      if (runState !== "RUN_STATE_IDLE") throw new Error("\u65E0\u6CD5\u8BC6\u522B\u540E\u53F0\u4F1A\u8BDD\u72B6\u6001\uFF0C\u8BF7\u68C0\u67E5 Antigravity \u7248\u672C");
      idleSince ??= Date.now();
      const cleaned = cleanModelCommitOutput(readTranscriptContent(appDataDir, conversationId) ?? "");
      if (cleaned) return { ok: true, message: cleaned, model: "flash_lite", provider: "antigravity-ls" };
      if (Date.now() - idleSince >= 2500) break;
    }
    throw new Error(idleSince === void 0 ? "\u540E\u53F0\u6A21\u578B\u751F\u6210\u8D85\u65F6" : "\u540E\u53F0\u4F1A\u8BDD\u672A\u8FD4\u56DE\u6709\u6548 commit \u6587\u672C");
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err)
    };
  } finally {
    if (conversationId) {
      await callConversationService(
        address,
        csrfToken,
        "DeleteConversation",
        { conversationId },
        2500
      ).catch(() => void 0);
    }
  }
}
async function generateViaGeminiApi(prompt, deps) {
  const apiKey = (deps.geminiApiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) return null;
  const model = (deps.geminiModel ?? process.env.AGY_GIT_MODEL)?.trim() || DEFAULT_GEMINI_MODEL;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 }
        }),
        signal: AbortSignal.timeout(25e3)
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini API HTTP ${res.status}: ${errText}`);
    }
    const json = await res.json();
    const rawText = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    const cleaned = cleanModelCommitOutput(rawText);
    if (!cleaned) {
      throw new Error("Gemini API \u8FD4\u56DE\u5185\u5BB9\u4E3A\u7A7A");
    }
    return {
      ok: true,
      message: cleaned,
      model,
      provider: "gemini-api"
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err)
    };
  }
}
async function generateViaCli(prompt, deps) {
  const cli = deps.cliPath ?? [
    path6.join(os5.homedir(), ".gemini", "bin", "agy"),
    path6.join(os5.homedir(), ".local", "bin", "agy")
  ].find((file) => fs6.existsSync(file)) ?? "agy";
  const cwd = await fs6.promises.mkdtemp(path6.join(os5.tmpdir(), "agy-git-draft-"));
  try {
    const env = { ...process.env, PWD: cwd };
    for (const key of Object.keys(env)) {
      if (key.startsWith("ANTIGRAVITY_")) delete env[key];
    }
    const run = promisify3(execFile3)(cli, [
      ...deps.cliModel ? ["--model", deps.cliModel] : [],
      "--disable-slash-commands",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--print-timeout",
      "40s",
      "--print",
      ""
    ], { cwd, env, timeout: deps.maxWaitMs ?? DEFAULT_MAX_WAIT_MS, killSignal: "SIGKILL" });
    run.child.stdin?.on("error", () => {
    }).end(
      JSON.stringify({ event: "user", message: { role: "user", content: prompt } }) + "\n"
    );
    const { stdout } = await run;
    for (const line of stdout.trim().split(/\r?\n/).reverse()) {
      const { event, result } = JSON.parse(line);
      if (event !== "result") continue;
      if (result?.status === "SUCCESS" && typeof result.response === "string") {
        const message = cleanModelCommitOutput(result.response);
        if (message) return { ok: true, message, model: deps.cliModel || "agy CLI", provider: "agy-cli" };
      }
      break;
    }
    return { ok: false, reason: "agy CLI \u672A\u8FD4\u56DE\u6709\u6548\u7684\u63D0\u4EA4\u4FE1\u606F" };
  } catch (err) {
    const missing = err.code === "ENOENT";
    return { ok: false, reason: missing ? "\u672A\u627E\u5230 agy CLI" : "agy CLI \u751F\u6210\u5931\u8D25\u6216\u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u767B\u5F55\u72B6\u6001" };
  } finally {
    await fs6.promises.rm(cwd, { recursive: true, force: true });
  }
}
async function generateAiCommitDraft(req, deps = {}) {
  const prompt = buildCommitPrompt(req);
  if (deps.mode === "session") return { ok: false, reason: "\u8BF7\u4ECE\u5F53\u524D\u4F1A\u8BDD\u4FA7\u680F\u751F\u6210\u8349\u7A3F" };
  if (deps.mode === "cli") return generateViaCli(prompt, deps);
  if (deps.mode === "openai") {
    if (!deps.openai) return { ok: false, reason: "\u8BF7\u5148\u914D\u7F6E\u517C\u5BB9 OpenAI \u7684 API" };
    try {
      const message = cleanModelCommitOutput(await chatCompletion(deps.openai, prompt, deps.maxWaitMs));
      if (!message) throw new Error("API \u8FD4\u56DE\u7684\u63D0\u4EA4\u4FE1\u606F\u4E3A\u7A7A");
      return { ok: true, message, model: deps.openai.model, provider: "openai" };
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : "API \u8BF7\u6C42\u5931\u8D25" };
    }
  }
  const lsResult = await generateViaAntigravityLs(prompt, deps);
  if (lsResult?.ok) return lsResult;
  const apiResult = await generateViaGeminiApi(prompt, deps);
  if (apiResult?.ok) return apiResult;
  return apiResult ?? lsResult ?? generateViaCli(prompt, deps);
}

// src/server/tools.ts
var APP_URI = "ui://agy-git/app.html";
var APP_MIME_TYPE = "text/html;profile=mcp-app";
var apiFields = {
  openaiBaseUrl: { type: "string" },
  openaiModel: { type: "string" },
  openaiApiKey: { type: "string", description: "\u7701\u7565\u4FDD\u7559\u540C\u4E00\u5730\u5740\u7684\u5DF2\u6709\u5BC6\u94A5\uFF0C\u7A7A\u5B57\u7B26\u4E32\u6E05\u9664\u3002" }
};
var TOOL_DEFINITIONS = [
  {
    name: "open_git_panel",
    title: "Git \u4F1A\u8BDD\u7BA1\u7406",
    description: "\u6253\u5F00 Antigravity Git \u4F1A\u8BDD\u7BA1\u7406\u4FA7\u8FB9\u680F\u6216\u5168\u5C40\u9762\u677F\uFF1A\u67E5\u770B\u6309\u4F1A\u8BDD\u5206\u7EC4\u7684\u6539\u52A8\u3001\u57FA\u4E8E AGENTS.md \u81EA\u52A8\u751F\u6210 commit message\u3001\u6267\u884C\u6309\u4F1A\u8BDD\u9694\u79BB\u63D0\u4EA4\u3001\u5207\u6362\u5206\u652F\u3001\u7BA1\u7406 Stash \u4E0E\u67E5\u770B\u63D0\u4EA4\u5386\u53F2\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: {
          type: "string",
          description: "\u53EF\u9009\uFF1AGit \u4ED3\u5E93\u8DEF\u5F84\uFF08\u7701\u7565\u65F6\u81EA\u52A8\u5B9A\u4F4D\u5F53\u524D\u6D3B\u8DC3\u5DE5\u4F5C\u533A\u4ED3\u5E93\uFF09"
        },
        tab: {
          type: "string",
          enum: ["overview", "changes"],
          description: "\u53EF\u9009\uFF1A\u6253\u5F00\u65F6\u9ED8\u8BA4\u5C55\u793A\u7684\u6807\u7B7E\u9875\uFF08Git \u603B\u89C8 / \u53D8\u66F4\u8BB0\u5F55\uFF09"
        }
      }
    },
    _meta: {
      ui: {
        resourceUri: APP_URI
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Git \u4F1A\u8BDD\u7BA1\u7406" },
          { type: "global", title: "Git \u4F1A\u8BDD\u7BA1\u7406" }
        ]
      }
    }
  },
  {
    name: "git_status",
    title: "\u67E5\u770B Git \u4E0E\u4F1A\u8BDD\u53D8\u66F4\u72B6\u6001",
    description: "\u83B7\u53D6\u5F53\u524D\u4ED3\u5E93\u5206\u652F\u3001\u540C\u6B65\u72B6\u6001\u4EE5\u53CA\u6309 Antigravity \u4F1A\u8BDD\uFF08conversationId\uFF09\u5206\u7EC4\u7684\u672A\u63D0\u4EA4\u6587\u4EF6\u5217\u8868\uFF08\u5305\u542B\u591A\u4F1A\u8BDD\u5171\u7528\u6587\u4EF6\u8B66\u544A\u4E0E\u672A\u5F52\u5C5E\u6587\u4EF6\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        conversationId: { type: "string", description: "\u53EF\u9009\uFF1A\u5F53\u524D\u4F1A\u8BDD ID\uFF0C\u7528\u4E8E\u9AD8\u4EAE\u672C\u4F1A\u8BDD\u6539\u52A8" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_commit_context",
    title: "\u83B7\u53D6\u63D0\u4EA4\u89C4\u5219\u4E0E\u53D8\u66F4\u4E0A\u4E0B\u6587",
    description: "\u8BFB\u53D6\u8BBE\u7F6E\u4E2D\u9009\u5B9A\u7684\u63D0\u4EA4\u89C4\u5219\uFF0C\u5E76\u805A\u5408\u6307\u5B9A\u4F1A\u8BDD\u6216\u6587\u4EF6\u7684\u7CBE\u7B80 git diff \u4E0E\u4F1A\u8BDD\u610F\u56FE\u3002",
    inputSchema: {
      type: "object",
      properties: {
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        sessionId: { type: "string", description: "\u53EF\u9009\uFF1A\u76EE\u6807\u4F1A\u8BDD ID\uFF08\u5982\u5F53\u524D\u4F1A\u8BDD\u6216 unassigned\uFF09" },
        files: {
          type: "array",
          items: { type: "string" },
          description: "\u53EF\u9009\uFF1A\u6307\u5B9A\u8981\u751F\u6210 commit \u7684\u6587\u4EF6\u76F8\u5BF9\u8DEF\u5F84\u5217\u8868"
        }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "set_commit_draft",
    title: "\u5199\u5165 Commit \u8349\u7A3F\u5230\u4FA7\u8FB9\u680F\u9762\u677F",
    description: "\u5C06\u751F\u6210\u7684 commit message \u4FDD\u5B58\u5230\u9762\u677F\u8349\u7A3F\u533A\uFF0C\u5E76\u5237\u65B0\u4FA7\u8FB9\u680F UI \u8BA9\u7528\u6237\u76F4\u63A5\u9884\u89C8\u3001\u5FAE\u8C03\u5E76\u70B9\u51FB\u63D0\u4EA4\u3002",
    inputSchema: {
      type: "object",
      properties: {
        requestId: { type: "string", description: "\u9762\u677F\u63D0\u4F9B\u7684\u8349\u7A3F\u8BF7\u6C42\u7F16\u53F7\uFF0C\u539F\u6837\u4F20\u5165" },
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        message: { type: "string", description: "\u751F\u6210\u7684 commit message \u5185\u5BB9" },
        sessionId: { type: "string", description: "\u53EF\u9009\uFF1A\u5173\u8054\u7684\u4F1A\u8BDD ID" },
        files: {
          type: "array",
          items: { type: "string" },
          description: "\u53EF\u9009\uFF1A\u5173\u8054\u7684\u6587\u4EF6\u5217\u8868"
        }
      },
      required: ["message"]
    },
    _meta: {
      ui: {
        visibility: ["model", "app"]
      }
    }
  },
  {
    name: "git_commit",
    title: "\u6267\u884C Git \u63D0\u4EA4\uFF08\u652F\u6301\u6309\u4F1A\u8BDD\u9694\u79BB\u63D0\u4EA4\uFF09",
    description: "\u6267\u884C git commit\u3002\u4F20\u5165 sessionId \u6216 files \u65F6\u4EC5\u7CBE\u51C6\u63D0\u4EA4\u76EE\u6807\u6587\u4EF6\uFF0C\u4E0D\u4F1A\u8BEF\u63D0\u4EA4\u6682\u5B58\u533A\u4E2D\u5176\u4ED6\u65E0\u5173\u6587\u4EF6\uFF1B\u53EF\u9644\u5E26 Antigravity-Session trailer \u4FBF\u4E8E\u6EAF\u6E90\u3002",
    inputSchema: {
      type: "object",
      properties: {
        expectedStaged: { type: "array", items: { type: "string" }, description: "\u63D0\u4EA4\u6682\u5B58\u533A\u524D\u6838\u5BF9\u6587\u4EF6\u5217\u8868" },
        repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u4ED3\u5E93\u8DEF\u5F84" },
        message: { type: "string", description: "\u63D0\u4EA4\u8BF4\u660E\uFF08commit message\uFF09" },
        sessionId: { type: "string", description: "\u53EF\u9009\uFF1A\u4EC5\u63D0\u4EA4\u8BE5\u4F1A\u8BDD\u8FFD\u8E2A\u5230\u7684\u672A\u63D0\u4EA4\u6587\u4EF6" },
        files: {
          type: "array",
          items: { type: "string" },
          description: "\u53EF\u9009\uFF1A\u660E\u786E\u6307\u5B9A\u8981\u63D0\u4EA4\u7684\u6587\u4EF6\u8DEF\u5F84\u5217\u8868\uFF08\u4F18\u5148\u7EA7\u9AD8\u4E8E sessionId\uFF09"
        },
        stageAll: { type: "boolean", description: "\u53EF\u9009\uFF1A\u672A\u4F20 files/sessionId \u65F6\u662F\u5426\u5148\u6682\u5B58\u5168\u90E8\u6539\u52A8" },
        includeSessionTrailer: {
          type: "boolean",
          description: "\u53EF\u9009\uFF1A\u662F\u5426\u9644\u5E26 Antigravity-Session trailer\u3002\u81EA\u5B9A\u4E49\u89C4\u5219\u7981\u6B62\u65F6\u4E0D\u9644\u5E26\u3002"
        },
        amend: { type: "boolean", description: "\u53EF\u9009\uFF1A\u662F\u5426\u8FFD\u52A0\u4FEE\u6539\u4E0A\u4E00\u6B21\u63D0\u4EA4\uFF08git commit --amend\uFF09" }
      },
      required: ["message"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_stage",
    title: "\u6682\u5B58\u6587\u4EF6 (git add)",
    description: "\u6682\u5B58\u6307\u5B9A\u6587\u4EF6\u3001\u67D0\u4E2A\u4F1A\u8BDD\u7684\u5168\u90E8\u6587\u4EF6\uFF0C\u6216\u6682\u5B58\u6574\u4E2A\u5DE5\u4F5C\u533A\u6539\u52A8\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        sessionId: { type: "string" },
        all: { type: "boolean" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_unstage",
    title: "\u53D6\u6D88\u6682\u5B58 (git reset)",
    description: "\u5C06\u6307\u5B9A\u6587\u4EF6\u3001\u67D0\u4E2A\u4F1A\u8BDD\u7684\u6587\u4EF6\u6216\u5168\u90E8\u6682\u5B58\u533A\u6587\u4EF6\u79FB\u51FA\u6682\u5B58\u533A\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        sessionId: { type: "string" },
        all: { type: "boolean" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_branch",
    title: "\u5206\u652F\u7BA1\u7406",
    description: "\u5217\u51FA\u672C\u5730\u4E0E\u8FDC\u7A0B\u5206\u652F\u3001\u5207\u6362\u5230\u6307\u5B9A\u5206\u652F\u3001\u57FA\u4E8E\u5F53\u524D HEAD \u521B\u5EFA\u65B0\u5206\u652F\uFF0C\u6216\u5220\u9664\u672C\u5730\u975E\u5F53\u524D\u5206\u652F\uFF08\u5220\u9664\u987B\u663E\u5F0F\u4F20 confirm: true\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        action: { type: "string", enum: ["list", "checkout", "create", "delete"] },
        name: { type: "string", description: "checkout\u3001create \u6216 delete \u65F6\u7684\u5206\u652F\u540D" },
        force: {
          type: "boolean",
          description: "delete \u65F6\u662F\u5426\u5F3A\u5236\u5220\u9664\u672A\u5408\u5E76\u5206\u652F\uFF08git branch -D\uFF09\uFF1B\u9ED8\u8BA4 false\uFF08\u5B89\u5168\u5220\u9664 -d\uFF09"
        },
        confirm: {
          type: "boolean",
          description: "delete \u65F6\u7684\u660E\u786E\u786E\u8BA4\u6807\u8BB0\uFF0C\u5FC5\u987B\u663E\u5F0F\u4F20\u5165 true \u624D\u4F1A\u6267\u884C\u5220\u9664\u3002"
        }
      },
      required: ["action"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_sync",
    title: "\u8FDC\u7A0B\u540C\u6B65 (fetch / pull / push)",
    description: "\u6267\u884C git fetch\u3001git pull \u6216 git push \u540C\u6B65\u8FDC\u7A0B\u4ED3\u5E93\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        action: { type: "string", enum: ["fetch", "pull", "push"] },
        setUpstream: { type: "boolean", description: "push \u65F6\u662F\u5426\u9644\u5E26 -u origin <branch>" }
      },
      required: ["action"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_stash",
    title: "\u7BA1\u7406 Git Stash",
    description: "\u5217\u51FA\u3001\u521B\u5EFA\uFF08push\uFF09\u3001\u5F39\u51FA\uFF08pop\uFF09\u6216\u5220\u9664\uFF08drop\uFF09Git \u6682\u5B58\u6808\u6761\u76EE\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        action: { type: "string", enum: ["list", "push", "pop", "drop"] },
        message: { type: "string", description: "push \u65F6\u7684\u5907\u6CE8\u8BF4\u660E" },
        ref: { type: "string", description: "pop/drop \u65F6\u7684 stash \u5F15\u7528\uFF0C\u5982 stash@{0}" },
        includeUntracked: { type: "boolean", description: "push \u65F6\u662F\u5426\u5305\u542B\u672A\u8DDF\u8E2A\u6587\u4EF6\uFF08\u9ED8\u8BA4 true\uFF09" }
      },
      required: ["action"]
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  {
    name: "git_log",
    title: "\u67E5\u770B\u63D0\u4EA4\u5386\u53F2",
    description: "\u67E5\u770B\u6700\u8FD1\u63D0\u4EA4\u8BB0\u5F55\uFF0C\u5E76\u81EA\u52A8\u89E3\u6790\u5176\u4E2D\u7684 Antigravity-Session \u6EAF\u6E90\u6807\u8BB0\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        limit: { type: "number", description: "\u8FD4\u56DE\u6761\u6570\uFF081-100\uFF0C\u9ED8\u8BA4 25\uFF09" }
      }
    },
    _meta: { ui: { visibility: ["model", "app"] } }
  },
  // ---- App-only UI helper tools ----
  {
    name: "app_refresh_state",
    title: "\u5237\u65B0\u9762\u677F\u72B6\u6001",
    description: "\u4F9B MCP App UI \u5237\u65B0\u4ED3\u5E93\u72B6\u6001\u3001\u4F1A\u8BDD\u5206\u7EC4\u3001\u5206\u652F\u3001Stash \u4E0E\u5386\u53F2\u6570\u636E\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        requestId: { type: "string" },
        persistRepo: { type: "boolean" },
        contextOnly: { type: "boolean" }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_generate_ai_draft",
    title: "\u540E\u53F0\u751F\u6210 Commit \u8349\u7A3F",
    description: "\u4F9B MCP App UI \u5728\u540E\u53F0\u6309\u63D0\u4EA4\u89C4\u5219\u548C\u9009\u5B9A\u8303\u56F4\u7684 Diff \u751F\u6210 commit \u8349\u7A3F\uFF0C\u4E0D\u5411\u5F53\u524D\u4F1A\u8BDD\u53D1\u9001\u6D88\u606F\u3002",
    inputSchema: {
      type: "object",
      properties: {
        generationMode: { type: "string", enum: GENERATION_MODES },
        openaiBaseUrl: { type: "string" },
        requestId: { type: "string", description: "\u9762\u677F\u63D0\u4F9B\u7684\u8349\u7A3F\u8BF7\u6C42\u7F16\u53F7\uFF0C\u539F\u6837\u4F20\u5165" },
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string" },
        sessionId: { type: "string" },
        files: { type: "array", items: { type: "string" } }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_file_diff",
    title: "\u83B7\u53D6\u5355\u6587\u4EF6 Diff",
    description: "\u4F9B MCP App UI \u6309\u9700\u83B7\u53D6\u5355\u4E2A\u6587\u4EF6\u7684 unified diff\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        filePath: { type: "string" },
        staged: { type: "boolean" }
      },
      required: ["filePath"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_detail",
    title: "\u83B7\u53D6\u63D0\u4EA4\u8BE6\u60C5 Diff",
    description: "\u4F9B MCP App UI \u6309\u9700\u83B7\u53D6\u67D0\u6B21\u63D0\u4EA4\u7684\u6539\u52A8\u6458\u8981\u4E0E patch\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" }
      },
      required: ["hash"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_summary",
    title: "\u83B7\u53D6\u63D0\u4EA4\u6587\u4EF6\u5217\u8868\u4E0E\u7EDF\u8BA1",
    description: "\u4F9B MCP App UI \u5C55\u793A\u67D0\u6B21\u63D0\u4EA4\u7684\u6587\u4EF6\u5217\u8868\u4E0E +N \u2212M \u589E\u5220\u884C\u7EDF\u8BA1\uFF08\u4E00\u6B21\u8C03\u7528\u8FD4\u56DE\u5168\u90E8\u6587\u4EF6\uFF0C\u4E0D\u6309\u6587\u4EF6\u6279\u91CF\u62C9\u53D6\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" }
      },
      required: ["hash"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_revert_commit",
    title: "\u8FD8\u539F\u6B64\u63D0\u4EA4",
    description: "\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u8FD8\u539F\u6307\u5B9A\u63D0\u4EA4\uFF08\u65B0\u589E\u4E00\u4E2A revert \u63D0\u4EA4\uFF0C\u4E0D\u91CD\u5199\u5386\u53F2\uFF09\u3002\u51B2\u7A81\u6216\u76EE\u6807\u6587\u4EF6\u88AB\u672A\u63D0\u4EA4\u6539\u52A8\u5360\u7528\u65F6\u81EA\u52A8\u53D6\u6D88\u5E76\u4FDD\u6301\u5DE5\u4F5C\u533A\u4E0D\u53D8\u3002\u5408\u5E76\u63D0\u4EA4\u9700\u8981\u4E3B\u7EBF\uFF0C\u9762\u677F\u4E0D\u652F\u6301\uFF0C\u4F1A\u76F4\u63A5\u62D2\u7EDD\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" },
        confirm: {
          type: "boolean",
          description: "\u5FC5\u987B\u663E\u5F0F\u4E3A true\uFF1B\u7F3A\u7701\u65F6\u62D2\u7EDD\u6267\u884C\uFF08\u4F9B UI \u7684\u4E8C\u6B21\u786E\u8BA4\u4F7F\u7528\uFF09"
        }
      },
      required: ["hash", "confirm"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_reset_commit",
    title: "\u91CD\u7F6E\u5230\u6B64\u63D0\u4EA4",
    description: "\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u628A\u5F53\u524D\u5206\u652F\u79FB\u5230\u6307\u5B9A\u63D0\u4EA4\u3002mode=soft \u4FDD\u7559\u6539\u52A8\u5728\u6682\u5B58\u533A\uFF0Cmixed \u4FDD\u7559\u5728\u5DE5\u4F5C\u533A\uFF0Chard \u4E22\u5F03\u5DF2\u8DDF\u8E2A\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u6539\u52A8\uFF0C\u9047\u5230\u672A\u8DDF\u8E2A\u8DEF\u5F84\u51B2\u7A81\u4F1A\u62D2\u7EDD\u6267\u884C\u3002",
    inputSchema: {
      type: "object",
      properties: {
        expectedLoss: { type: "array", items: { type: "string" } },
        repoPath: { type: "string" },
        hash: { type: "string" },
        mode: { type: "string", enum: ["soft", "mixed", "hard"], description: "\u9ED8\u8BA4 mixed" },
        confirm: {
          type: "boolean",
          description: "\u5FC5\u987B\u663E\u5F0F\u4E3A true\uFF1Bhard \u6A21\u5F0F\u8FD8\u8981\u6C42 confirmHard=true"
        },
        confirmHard: {
          type: "boolean",
          description: "mode=hard \u65F6\u5FC5\u987B\u4E3A true\uFF0C\u8868\u793A\u7528\u6237\u5DF2\u770B\u5230\u5C06\u88AB\u4E22\u5F03\u7684\u6587\u4EF6\u5217\u8868"
        }
      },
      required: ["hash", "confirm"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_preview_reset",
    title: "\u9884\u89C8\u91CD\u7F6E\u5C06\u4E22\u5F03\u7684\u6539\u52A8",
    description: "\u4F9B MCP App UI \u5728\u91CD\u7F6E\u786E\u8BA4\u6846\u91CC\u5217\u51FA hard \u91CD\u7F6E\u4F1A\u4E22\u5F03\u7684\u5DF2\u8DDF\u8E2A\u6587\u4EF6\uFF0C\u53CA\u672A\u8DDF\u8E2A\u8DEF\u5F84\u51B2\u7A81\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" }
      },
      required: ["hash"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_create_tag",
    title: "\u521B\u5EFA\u6807\u7B7E",
    description: "\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u4E8E\u6307\u5B9A\u63D0\u4EA4\u521B\u5EFA\u6807\u7B7E\u3002\u586B\u4E86 message \u521B\u5EFA\u9644\u6CE8\u6807\u7B7E\uFF08annotated\uFF09\uFF0C\u5426\u5219\u521B\u5EFA\u8F7B\u91CF\u6807\u7B7E\u3002\u5DF2\u5B58\u5728\u7684\u6807\u7B7E\u4E0D\u4F1A\u88AB\u79FB\u52A8\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" },
        name: { type: "string" },
        message: { type: "string", description: "\u53EF\u9009\uFF1A\u586B\u5199\u540E\u521B\u5EFA\u9644\u6CE8\u6807\u7B7E" },
        confirm: {
          type: "boolean",
          description: "\u5FC5\u987B\u663E\u5F0F\u4E3A true\uFF1B\u7F3A\u7701\u65F6\u62D2\u7EDD\u6267\u884C"
        }
      },
      required: ["hash", "name", "confirm"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_log",
    title: "\u6309\u5F15\u7528\u8BFB\u53D6\u63D0\u4EA4\u5386\u53F2",
    description: "\u4F9B MCP App UI \u5728\u603B\u89C8\u91CC\u6309\u5206\u652F / \u6807\u7B7E / HEAD \u8BFB\u53D6\u63D0\u4EA4\u5386\u53F2\uFF08\u542B\u7236\u63D0\u4EA4\u4E0E\u88C5\u9970\u4FE1\u606F\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        skip: { type: "integer", minimum: 0 },
        repoPath: { type: "string" },
        ref: { type: "string", description: "\u5206\u652F\u3001\u6807\u7B7E\u6216 HEAD\uFF1B\u7701\u7565\u65F6\u4E3A HEAD" },
        limit: { type: "number", description: "\u8FD4\u56DE\u6761\u6570\uFF081-400\uFF0C\u9ED8\u8BA4 60\uFF09" }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_commit_file_diff",
    title: "\u83B7\u53D6\u63D0\u4EA4\u4E2D\u5355\u6587\u4EF6 Diff",
    description: "\u4F9B MCP App UI \u67E5\u770B\u67D0\u6B21\u63D0\u4EA4\u91CC\u5355\u4E2A\u6587\u4EF6\u7684 patch\uFF08\u5408\u5E76\u63D0\u4EA4\u6309\u7B2C\u4E00\u7236\u63D0\u4EA4\u8BA1\u7B97\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        hash: { type: "string" },
        filePath: { type: "string" },
        origPath: { type: "string", description: "\u91CD\u547D\u540D/\u590D\u5236\u524D\u7684\u8DEF\u5F84\uFF0C\u7528\u4E8E\u8BA9 patch \u8DEF\u5F84\u8FC7\u6EE4\u540C\u65F6\u547D\u4E2D\u4E24\u4FA7" }
      },
      required: ["hash", "filePath"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_generate_fast_draft",
    title: "\u5373\u65F6\u89C4\u5219\u751F\u6210 Commit \u8349\u7A3F",
    description: "\u4F9B MCP App UI \u6839\u636E AGENTS.md \u89C4\u5219\u3001\u9009\u4E2D\u6587\u4EF6\u548C\u4F1A\u8BDD\u6807\u9898\u5373\u65F6\u751F\u6210 commit \u8349\u7A3F\u3002",
    inputSchema: {
      type: "object",
      properties: {
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string" },
        sessionId: { type: "string" },
        files: { type: "array", items: { type: "string" } }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_save_draft",
    title: "\u6301\u4E45\u5316\u8349\u7A3F",
    description: "\u4F9B MCP App UI \u4FDD\u5B58\u6B63\u5728\u7F16\u8F91\u7684 commit message \u8349\u7A3F\u3002",
    inputSchema: {
      type: "object",
      properties: {
        stagedOnly: { type: "boolean", description: "\u4EC5\u4F7F\u7528\u6682\u5B58\u533A\u5FEB\u7167" },
        repoPath: { type: "string" },
        message: { type: "string" },
        sessionId: { type: "string" },
        files: { type: "array", items: { type: "string" } }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_discard_files",
    title: "\u653E\u5F03\u5DE5\u4F5C\u533A\u6539\u52A8",
    description: '\u4F9B MCP App UI \u5728\u7528\u6237\u786E\u8BA4\u540E\u653E\u5F03\u6307\u5B9A\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u4FEE\u6539\u3002\u9ED8\u8BA4\u53EA\u4E22\u5F03\u5DE5\u4F5C\u533A\u4E00\u4FA7\uFF08\u9ED8\u8BA4 side=worktree\uFF09\uFF0C\u6682\u5B58\u533A\u7684\u5FEB\u7167\u4FDD\u7559\uFF1B\u4F20 side="all" \u624D\u8FDE\u6682\u5B58\u533A\u4E00\u8D77\u4E22\u5F03\u3002',
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        side: {
          type: "string",
          enum: ["worktree", "all"],
          description: "\u53EF\u9009\uFF1Aworktree \u53EA\u4E22\u5F03\u5DE5\u4F5C\u533A\u6539\u52A8\uFF08\u9ED8\u8BA4\uFF09\uFF0Call \u8FDE\u540C\u6682\u5B58\u533A\u4E00\u8D77\u4E22\u5F03"
        }
      },
      required: ["files"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_reassign_files",
    title: "\u8C03\u6574\u6587\u4EF6\u4F1A\u8BDD\u5F52\u5C5E",
    description: "\u4F9B MCP App UI \u5C06\u6307\u5B9A\u6587\u4EF6\u5F52\u5C5E\u5230\u76EE\u6807\u4F1A\u8BDD\u6216\u8BBE\u4E3A\u672A\u5F52\u5C5E\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        files: { type: "array", items: { type: "string" } },
        targetSessionId: { type: ["string", "null"] }
      },
      required: ["files"]
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_test_openai",
    title: "\u6D4B\u8BD5 API \u8FDE\u63A5",
    description: "\u7528\u7B80\u77ED\u7684\u6D4B\u8BD5\u6D88\u606F\u68C0\u67E5\u6A21\u578B\u662F\u5426\u53EF\u7528\uFF0C\u4E0D\u8BFB\u53D6\u4ED3\u5E93\uFF0C\u4E5F\u4E0D\u4FDD\u5B58\u8BBE\u7F6E\u3002",
    inputSchema: { type: "object", properties: apiFields, required: ["openaiBaseUrl", "openaiModel"] },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_update_prefs",
    title: "\u66F4\u65B0\u7528\u6237\u504F\u597D",
    description: "\u4F9B MCP App UI \u6301\u4E45\u5316\u63D0\u4EA4\u4FE1\u606F\u751F\u6210\u65B9\u5F0F\u3001\u6EAF\u6E90\u6807\u8BB0\u3001\u6700\u8FD1\u4ED3\u5E93\u548C\u81EA\u5B9A\u4E49\u63D0\u4EA4\u89C4\u5219\u3002",
    inputSchema: {
      type: "object",
      properties: {
        repoPath: { type: "string" },
        includeSessionTrailer: { type: "boolean" },
        autoUpdate: { type: "boolean", description: "\u68C0\u6D4B\u5230\u65B0\u7248\u672C\u65F6\u81EA\u52A8\u62C9\u53D6\u5E76\u6784\u5EFA\u66F4\u65B0\uFF08\u4EC5\u5DE5\u4F5C\u533A\u5E72\u51C0\u65F6\u751F\u6548\uFF09" },
        lastSelectedRepo: { type: ["string", "null"] },
        customCommitRules: { type: "string", description: "\u5168\u5C40\u63D0\u4EA4\u89C4\u5219\u5185\u5BB9\u3002" },
        commitRuleSource: { type: "string", enum: COMMIT_RULE_SOURCES },
        generationMode: { type: "string", enum: GENERATION_MODES },
        locale: { type: "string", enum: UI_LOCALES },
        cliModel: { type: "string" },
        ...apiFields
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_check_update",
    title: "\u68C0\u67E5\u63D2\u4EF6\u66F4\u65B0",
    description: "\u4F9B MCP App UI \u68C0\u67E5 agy-git \u65B0\u7248\u672C\uFF08\u4F18\u5148 GitHub Releases\uFF0C\u65E0 Release \u65F6\u56DE\u9000\u5BF9\u6BD4\u8FDC\u7AEF\u4E3B\u5206\u652F\uFF09\u3002\u652F\u6301\u51B7\u5374\u7F13\u5B58\u4E0E\u53EF\u9009\u81EA\u52A8\u66F4\u65B0\u3002",
    inputSchema: {
      type: "object",
      properties: {
        force: { type: "boolean", description: "\u662F\u5426\u5FFD\u7565 6 \u5C0F\u65F6\u51B7\u5374\u7F13\u5B58\u5F3A\u5236\u68C0\u67E5" },
        autoApply: { type: "boolean", description: "\u82E5\u7528\u6237\u5F00\u542F\u81EA\u52A8\u66F4\u65B0\u4E14\u5F53\u524D\u5B89\u88C5\u72B6\u6001\u5B89\u5168\uFF0C\u662F\u5426\u5728\u68C0\u6D4B\u5230\u66F4\u65B0\u540E\u81EA\u52A8\u6267\u884C\u66F4\u65B0" }
      }
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_apply_update",
    title: "\u6267\u884C\u63D2\u4EF6\u66F4\u65B0",
    description: "\u4F9B MCP App UI \u62C9\u53D6\u5E76\u6784\u5EFA/\u5B89\u88C5 agy-git \u6700\u65B0\u7248\u672C\u3002Git \u8F6F\u94FE\u63A5\u5B89\u88C5\u4F1A\u6821\u9A8C\u5DE5\u4F5C\u533A\u5E72\u51C0\u540E\u5FEB\u8FDB\u62C9\u53D6\u5E76\u6784\u5EFA\uFF1B\u72EC\u7ACB\u590D\u5236\u5B89\u88C5\u4F1A\u4E0B\u8F7D\u66F4\u65B0\u5305\u5E76\u4FDD\u7559 .data \u76EE\u5F55\u3002",
    inputSchema: {
      type: "object",
      properties: {}
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_restart_server",
    title: "\u91CD\u542F\u63D2\u4EF6 MCP \u670D\u52A1",
    description: "\u4F9B MCP App UI \u5728\u66F4\u65B0\u5B8C\u6210\u540E\u5B89\u5168\u9000\u51FA\u65E7 MCP Server \u8FDB\u7A0B\uFF0C\u4EE5\u4FBF\u5BBF\u4E3B\u91CD\u65B0\u62C9\u8D77\u6700\u65B0\u6784\u5EFA\u4EA7\u7269\u3002",
    inputSchema: {
      type: "object",
      properties: {}
    },
    _meta: { ui: { visibility: ["app"] } }
  }
];
var LIVE_REPO_TTL_MS = 30 * 6e4;
async function firstRepo(paths) {
  for (const candidate of paths) {
    if (!candidate || !fs7.existsSync(candidate)) continue;
    const root = await findRepoRoot(candidate);
    if (root) return root;
  }
  return null;
}
async function resolveTargetRepo(store, requestedRepoPath, ctx = {}) {
  if (requestedRepoPath !== void 0) return firstRepo([requestedRepoPath]);
  const paths = [...ctx.metaWorkspacePaths ?? [], ...ctx.roots ?? []];
  if (paths.length) return firstRepo(paths);
  const runtime = store.getRuntime();
  const observedId = runtime.activeRepoConvId || (!runtime.activeRepoSeenAt ? runtime.activeConversationId : void 0);
  const liveId = ctx.conversationId?.trim();
  const projectId = ctx.projectId?.trim();
  const conversationId = liveId || (!projectId ? getActiveConversationId(store) : null);
  const sameObservation = conversationId && conversationId === observedId;
  if (sameObservation && runtime.activeWorkspacePath && !runtime.activeRepoRoot) {
    return firstRepo([runtime.activeWorkspacePath]);
  }
  const mapped = conversationId ? runtime.conversationRepoMap?.[conversationId] : void 0;
  const workspace = conversationId ? await conversationWorkspace(conversationId) : void 0;
  if (workspace?.folders.length) {
    const folders = workspace.folders;
    if (mapped && folders.includes(mapped)) return firstRepo([mapped, ...folders]);
    return firstRepo(folders);
  }
  if (workspace && !workspace.projectId && !projectId) return null;
  const root = await firstRepo([mapped, sameObservation ? runtime.activeRepoRoot : void 0]);
  if (root) return root;
  const project = projectId || workspace?.projectId || (conversationId && !ctx.skipRemoteLookup ? (await fetchConversationInfo(conversationId)).projectId : void 0);
  if (project) {
    const folders = projectFolders(project);
    if (folders) return firstRepo(folders);
    if (!liveId && !runtime.activeRepoRoot && runtime.activeWorkspacePath) return null;
    return firstRepo([runtime.projectRepoMap?.[project]]);
  }
  if (liveId) return null;
  return firstRepo([runtime.activeRepoRoot]);
}
function getActiveConversationId(store, explicitConvId, ctx) {
  if (explicitConvId?.trim()) return explicitConvId.trim();
  if (ctx?.conversationId?.trim()) return ctx.conversationId.trim();
  if (ctx?.projectId) return null;
  const runtime = store.getRuntime();
  return runtime.activeRepoConvId || runtime.activeConversationId || null;
}
async function resolveFilesForSession(store, repoRoot, sessionId, ctx) {
  const status = await getRepoStatus(repoRoot);
  const groups = await store.buildSessionGroups(
    repoRoot,
    status.files,
    getActiveConversationId(store, void 0, ctx),
    (convId) => fetchConversationTitle(convId)
  );
  const matched = groups.find((g) => g.conversationId === sessionId);
  return {
    files: matched ? matched.files.map((f) => f.path) : [],
    group: matched
  };
}
var HISTORY_RULE_LOG_LIMIT = 20;
async function resolveRulesForRepo(repoRoot, targetFiles, prefs, existingLogs) {
  if (getCommitRuleSource(prefs) === "history") {
    const logs = existingLogs ?? (repoRoot ? await getLog(repoRoot, HISTORY_RULE_LOG_LIMIT).catch(() => []) : []);
    return resolveCommitRules(repoRoot, targetFiles, prefs, logs);
  }
  return resolveCommitRules(repoRoot, targetFiles, prefs);
}
async function buildPanelData(store, opts = {}) {
  const runtime = store.getRuntime();
  const prefs = store.getPrefs();
  const activeConversationId = getActiveConversationId(store, opts.conversationId, opts.ctx);
  const ctx = opts.conversationId?.trim() ? { ...opts.ctx, conversationId: opts.conversationId.trim() } : opts.ctx;
  const repoRoot = await resolveTargetRepo(store, opts.repoPath, ctx);
  if (!repoRoot) {
    const mergedRepos = Array.from(
      new Set(runtime.recentRepos.filter((p) => fs7.existsSync(p)))
    );
    const ruleSource = getCommitRuleSource(prefs);
    const update2 = await getCachedUpdateInfo(store, ctx?.updaterOptions).catch(() => void 0);
    return {
      repo: null,
      activeConversationId,
      recentRepos: mergedRepos,
      sessions: [],
      commitRules: ruleSource === "project" || ruleSource === "history" ? null : resolveCommitRules(null, [], prefs),
      draft: null,
      branches: [],
      stashes: [],
      logs: [],
      tags: [],
      ...update2 ? { update: update2 } : {},
      prefs,
      initialTab: opts.tab,
      error: "\u672A\u68C0\u6D4B\u5230\u5F53\u524D\u4F1A\u8BDD\u6B63\u5728\u4F7F\u7528\u7684 Git \u5DE5\u4F5C\u533A\u3002\u8BF7\u5728\u7F16\u8F91\u5668\u4E2D\u6253\u5F00\u4E00\u4E2A Git \u9879\u76EE\u540E\u518D\u6253\u5F00\u672C\u9762\u677F\uFF1B\u9762\u677F\u4F1A\u81EA\u52A8\u8DDF\u968F\u6240\u5728\u5DE5\u4F5C\u533A\uFF0C\u65E0\u9700\u624B\u52A8\u9009\u62E9\u4ED3\u5E93\u3002"
    };
  }
  if (opts.persistSelection && opts.repoPath) {
    store.updatePrefs({ lastSelectedRepo: repoRoot });
  }
  const [repo, branches, stashes, logs, tags] = await Promise.all([
    getRepoStatus(repoRoot),
    listBranches(repoRoot),
    listStashes(repoRoot),
    getLog(repoRoot, 25),
    listTags(repoRoot)
  ]);
  const sessions = await store.buildSessionGroups(
    repoRoot,
    repo.files,
    activeConversationId,
    (convId) => fetchConversationTitle(convId)
  );
  const [stats, update] = await Promise.all([
    getChangeStats(repoRoot, repo.files).catch(() => void 0),
    getCachedUpdateInfo(store, ctx?.updaterOptions).catch(() => void 0)
  ]);
  const currentPrefs = store.getPrefs();
  const commitRules = resolveCommitRules(
    repoRoot,
    repo.files.map((f) => f.path),
    currentPrefs,
    logs
  );
  const draft = store.getDraft(repoRoot);
  const updatedRuntime = store.getRuntime();
  const recentRepos = Array.from(
    new Set([repoRoot, ...updatedRuntime.recentRepos].filter((p) => fs7.existsSync(p)))
  );
  return {
    repo,
    activeConversationId,
    recentRepos,
    sessions,
    commitRules,
    projectRules: commitRules.source === "project" ? commitRules : resolveCommitRules(repoRoot, repo.files.map((f) => f.path), { ...currentPrefs, commitRuleSource: "project" }),
    historyRules: commitRules.source === "history" ? commitRules : describeHistoryCommitRules(logs),
    draft,
    branches,
    stashes,
    logs,
    tags,
    ...stats ? { stats } : {},
    ...update ? { update } : {},
    prefs: currentPrefs,
    initialTab: opts.tab
  };
}
function summarizePanelText(data) {
  if (!data.repo) {
    return data.error || "\u5F53\u524D\u672A\u627E\u5230 Git \u4ED3\u5E93\u3002";
  }
  const sessionLines = data.sessions.map(
    (s) => `- ${s.isCurrent ? "[\u5F53\u524D\u4F1A\u8BDD] " : ""}${s.title} (${s.conversationId}): ${s.files.length} \u4E2A\u6587\u4EF6`
  );
  const ruleSummary = data.commitRules?.source === "global" ? "\u5DF2\u542F\u7528\u5168\u5C40\u63D0\u4EA4\u89C4\u5219" : data.commitRules?.source === "history" ? data.commitRules.previewExcerpt ? "\u5DF2\u542F\u7528\u5386\u53F2\u63D0\u4EA4\u53C2\u8003\u89C4\u5219" : "\u5DF2\u542F\u7528\u5386\u53F2\u63D0\u4EA4\u53C2\u8003\u89C4\u5219\uFF08\u6682\u65E0\u5386\u53F2\u63D0\u4EA4\uFF09" : data.commitRules?.source === "default" ? "\u5DF2\u542F\u7528\u9ED8\u8BA4\u63D0\u4EA4\u89C4\u5219" : data.commitRules?.sourceFiles.length ? `\u5DF2\u52A0\u8F7D\u89C4\u8303\uFF1A${data.commitRules.sourceFiles.join(", ")}` : "\u672A\u53D1\u73B0 AGENTS.md\uFF08\u9ED8\u8BA4 Conventional Commits\uFF09";
  return [
    `\u4ED3\u5E93\uFF1A${data.repo.repoName} (${data.repo.repoRoot})`,
    `\u5206\u652F\uFF1A${data.repo.branch}${data.repo.upstream ? ` -> ${data.repo.upstream} (\u2191${data.repo.ahead} \u2193${data.repo.behind})` : ""}`,
    `\u672A\u63D0\u4EA4\u6587\u4EF6\uFF1A${data.repo.files.length} \u4E2A | ${ruleSummary}`,
    ...sessionLines.length > 0 ? ["\u4F1A\u8BDD\u5206\u7EC4\uFF1A", ...sessionLines] : ["\u5DE5\u4F5C\u533A\u5E72\u51C0\uFF0C\u6682\u65E0\u672A\u63D0\u4EA4\u6539\u52A8\u3002"]
  ].join("\n");
}
async function syncRepoTrackingAfterGitWrite(store, repoRoot) {
  await store.withRepoLock(repoRoot, async () => {
    const status = await getRepoStatus(repoRoot);
    const head = status.isInitialCommit ? "" : (await runGit2(repoRoot, ["rev-parse", "HEAD"])).stdout.trim();
    const dirtyPaths = new Set(status.files.map((f) => f.path));
    store.pruneCleanSessionFiles(repoRoot, dirtyPaths);
    const prev = store.getSnapshot(repoRoot);
    const headChanged = prev.head !== void 0 && prev.head !== head;
    const nextFiles = /* @__PURE__ */ Object.create(null);
    for (const [relPath, info] of Object.entries(prev.files)) {
      if (!dirtyPaths.has(relPath)) continue;
      nextFiles[relPath] = headChanged ? { status: info.status, mtimeMs: info.mtimeMs, size: info.size } : info;
    }
    store.saveSnapshot(repoRoot, {
      head,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      files: nextFiles
    });
  });
}
async function handleToolCall(store, name, rawArgs = {}, ctx = {}) {
  try {
    const panelRead = name === "open_git_panel" || name === "app_refresh_state";
    if (panelRead && !rawArgs.repoPath && !ctx.conversationId && !ctx.projectId && !ctx.roots?.length && !ctx.metaWorkspacePaths?.length) {
      ctx = { ...ctx, conversationId: lastViewedConversationId() };
    }
    if (name === "open_git_panel") {
      const repoPath = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
      const tab = typeof rawArgs.tab === "string" ? rawArgs.tab : void 0;
      const data = await buildPanelData(store, {
        repoPath,
        tab,
        persistSelection: Boolean(repoPath),
        ctx
      });
      return {
        content: [{ type: "text", text: summarizePanelText(data) }],
        structuredContent: data
      };
    }
    if (name === "app_refresh_state") {
      if (rawArgs.contextOnly === true) {
        return {
          content: [],
          structuredContent: { activeConversationId: getActiveConversationId(store, void 0, ctx) }
        };
      }
      const repoPath = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
      const persistSelection = rawArgs.persistRepo === true && Boolean(repoPath);
      const data = await buildPanelData(store, { repoPath, persistSelection, ctx });
      if (data.repo && typeof rawArgs.requestId === "string") {
        data.draft = store.getDraftReply(data.repo.repoRoot, rawArgs.requestId);
      }
      return {
        content: [{ type: "text", text: summarizePanelText(data) }],
        structuredContent: data
      };
    }
    if (name === "git_status") {
      const repoPath = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
      const conversationId = typeof rawArgs.conversationId === "string" ? rawArgs.conversationId : void 0;
      const data = await buildPanelData(store, { repoPath, conversationId, ctx });
      return {
        content: [{ type: "text", text: summarizePanelText(data) }],
        structuredContent: {
          repo: data.repo,
          activeConversationId: data.activeConversationId,
          sessions: data.sessions,
          commitRules: data.commitRules
        }
      };
    }
    if (name === "app_update_prefs" || name === "app_test_openai") {
      const patch = {};
      if (rawArgs.locale !== void 0) {
        const requestedLocale = UI_LOCALES.find((l) => l === rawArgs.locale);
        if (!requestedLocale) {
          return { isError: true, content: [{ type: "text", text: "\u65E0\u6548\u7684\u754C\u9762\u8BED\u8A00\u3002" }] };
        }
        patch.locale = requestedLocale;
      }
      if (rawArgs.generationMode !== void 0) {
        const mode = GENERATION_MODES.find((m) => m === rawArgs.generationMode);
        if (!mode) throw new Error("\u65E0\u6548\u7684\u63D0\u4EA4\u4FE1\u606F\u751F\u6210\u65B9\u5F0F");
        patch.generationMode = mode;
      }
      if (typeof rawArgs.cliModel === "string") patch.cliModel = rawArgs.cliModel.trim() || void 0;
      const apiKey = typeof rawArgs.openaiApiKey === "string" ? rawArgs.openaiApiKey.trim() : void 0;
      if (name === "app_test_openai" || patch.generationMode === "openai" || apiKey !== void 0 || rawArgs.openaiBaseUrl !== void 0 || rawArgs.openaiModel !== void 0) {
        const baseUrl = normalizeApiUrl(typeof rawArgs.openaiBaseUrl === "string" ? rawArgs.openaiBaseUrl.trim() : "");
        const model = typeof rawArgs.openaiModel === "string" ? rawArgs.openaiModel.trim() : "";
        if (!model) throw new Error("\u8BF7\u586B\u5199\u6A21\u578B\u540D\u79F0");
        if (name === "app_test_openai") {
          await chatCompletion({ baseUrl, model, apiKey: apiKey ?? store.getOpenaiKey(baseUrl) }, "Reply only OK.", 15e3);
          return { content: [{ type: "text", text: "\u6A21\u578B\u8FDE\u63A5\u6210\u529F" }] };
        }
        patch.openaiBaseUrl = baseUrl;
        patch.openaiModel = model;
      }
      let commitRules;
      if (typeof rawArgs.includeSessionTrailer === "boolean") {
        patch.includeSessionTrailer = rawArgs.includeSessionTrailer;
      }
      if (typeof rawArgs.autoUpdate === "boolean") {
        patch.autoUpdate = rawArgs.autoUpdate;
      }
      if (rawArgs.lastSelectedRepo === null || rawArgs.lastSelectedRepo === "") {
        patch.lastSelectedRepo = void 0;
      } else if (typeof rawArgs.lastSelectedRepo === "string") {
        patch.lastSelectedRepo = rawArgs.lastSelectedRepo;
      }
      if (typeof rawArgs.customCommitRules === "string") {
        patch.customCommitRules = rawArgs.customCommitRules.trim() || void 0;
      }
      const requestedSource = COMMIT_RULE_SOURCES.find((source) => source === rawArgs.commitRuleSource);
      if (rawArgs.commitRuleSource !== void 0 && !requestedSource) {
        return { isError: true, content: [{ type: "text", text: "\u65E0\u6548\u7684\u63D0\u4EA4\u89C4\u5219\u6765\u6E90\u3002" }] };
      }
      if (requestedSource) patch.commitRuleSource = requestedSource;
      if (requestedSource || typeof rawArgs.customCommitRules === "string") {
        const repoRoot2 = typeof rawArgs.repoPath === "string" && rawArgs.repoPath ? await findRepoRoot(rawArgs.repoPath) : null;
        const files = repoRoot2 ? (await getRepoStatus(repoRoot2)).files.map((file) => file.path) : [];
        const nextPrefs = { ...store.getPrefs(), ...patch };
        const source = getCommitRuleSource(nextPrefs);
        if (source === "global" && !nextPrefs.customCommitRules?.trim()) {
          return { isError: true, content: [{ type: "text", text: "\u8BF7\u5148\u586B\u5199\u5168\u5C40\u63D0\u4EA4\u89C4\u5219\u3002" }] };
        }
        commitRules = (source === "project" || source === "history") && !repoRoot2 ? null : await resolveRulesForRepo(repoRoot2, files, nextPrefs);
      }
      const prefs = store.updatePrefs(patch, apiKey);
      return {
        content: [{ type: "text", text: "\u504F\u597D\u5DF2\u4FDD\u5B58\u3002" }],
        structuredContent: { prefs, ...commitRules === void 0 ? {} : { commitRules } }
      };
    }
    if (name === "app_check_update") {
      const force = rawArgs.force === true;
      const autoApply = rawArgs.autoApply === true;
      const update = await checkForUpdates(store, { force, autoApply }, ctx.updaterOptions);
      const summary = update.status === "updated" ? `\u5DF2\u81EA\u52A8\u66F4\u65B0\u81F3 ${update.latestVersion ?? update.currentVersion}\uFF0C\u91CD\u542F\u63D2\u4EF6\u670D\u52A1\u540E\u751F\u6548\u3002` : update.status === "available" ? `\u53D1\u73B0\u65B0\u7248\u672C ${update.latestVersion ?? update.latestCommit ?? ""}\u3002` : update.status === "error" ? `\u68C0\u67E5\u66F4\u65B0\u5931\u8D25\uFF1A${update.message ?? "\u672A\u77E5\u9519\u8BEF"}` : `\u5F53\u524D\u5DF2\u662F\u6700\u65B0\u7248\u672C (${update.currentVersion})\u3002`;
      return {
        content: [{ type: "text", text: summary }],
        structuredContent: { update }
      };
    }
    if (name === "app_apply_update") {
      const update = await applyUpdate(store, ctx.updaterOptions);
      if (update.status === "error") {
        return {
          isError: true,
          content: [{ type: "text", text: `\u66F4\u65B0\u5931\u8D25\uFF1A${update.message ?? "\u672A\u77E5\u9519\u8BEF"}` }],
          structuredContent: { update }
        };
      }
      const summary = update.status === "updated" ? `\u5DF2\u66F4\u65B0\u81F3 ${update.latestVersion ?? update.currentVersion}\uFF0C\u91CD\u542F\u63D2\u4EF6\u670D\u52A1\u6216\u91CD\u65B0\u6253\u5F00\u9762\u677F\u540E\u751F\u6548\u3002` : update.status === "available" && update.skipReason ? "\u68C0\u6D4B\u5230\u66F4\u65B0\uFF0C\u4F46\u5F53\u524D\u73AF\u5883\u4E0D\u6EE1\u8DB3\u5B89\u5168\u81EA\u52A8\u66F4\u65B0\u6761\u4EF6\uFF0C\u672A\u6539\u52A8\u672C\u5730\u6587\u4EF6\u3002" : `\u5F53\u524D\u5DF2\u662F\u6700\u65B0\u7248\u672C (${update.currentVersion})\u3002`;
      return {
        content: [{ type: "text", text: summary }],
        structuredContent: { update }
      };
    }
    if (name === "app_restart_server") {
      ctx.requestRestart?.();
      return {
        content: [{ type: "text", text: "\u6B63\u5728\u91CD\u542F\u63D2\u4EF6\u670D\u52A1\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u9762\u677F\u4EE5\u52A0\u8F7D\u65B0\u7248\u672C\u3002" }],
        structuredContent: { restarting: true }
      };
    }
    const repoPathArg = typeof rawArgs.repoPath === "string" ? rawArgs.repoPath : void 0;
    const repoRoot = repoPathArg === void 0 ? await resolveTargetRepo(store, void 0, ctx) : fs7.existsSync(repoPathArg) ? await findRepoRoot(repoPathArg) : null;
    if (!repoRoot) {
      return {
        isError: true,
        content: [{ type: "text", text: "\u672A\u68C0\u6D4B\u5230\u6709\u6548\u7684 Git \u4ED3\u5E93\uFF0C\u8BF7\u4F20\u5165\u6709\u6548\u7684 repoPath\u3002" }]
      };
    }
    if (name === "git_commit_context") {
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, void 0, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id)
      );
      let targetGroup;
      let targetFiles = explicitFiles;
      if (targetFiles.length === 0 && sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
        targetFiles = targetGroup ? targetGroup.files.map((f) => f.path) : [];
      } else if (targetFiles.length === 0) {
        const staged = status.files.filter((f) => f.staged).map((f) => f.path);
        const currentGroup = groups.find((g) => g.isCurrent);
        if (staged.length > 0) {
          targetFiles = staged;
        } else if (currentGroup && currentGroup.files.length > 0) {
          targetGroup = currentGroup;
          targetFiles = currentGroup.files.map((f) => f.path);
        } else {
          targetFiles = status.files.map((f) => f.path);
        }
      } else if (sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
      }
      const rules = await resolveRulesForRepo(repoRoot, targetFiles, store.getPrefs());
      const diff = targetFiles.length > 0 ? await getFilesCombinedDiff(repoRoot, targetFiles, 28 * 1024, rawArgs.stagedOnly === true) : "(\u6CA1\u6709\u68C0\u6D4B\u5230\u5F85\u63D0\u4EA4\u6539\u52A8)";
      const sharedWarnings = [];
      if (targetGroup) {
        for (const f of targetGroup.files) {
          if (targetFiles.includes(f.path) && f.sharedWith.length > 0) {
            sharedWarnings.push(`${f.path} \u540C\u65F6\u88AB\u5176\u4ED6\u4F1A\u8BDD\u4FEE\u6539 (${f.sharedWith.join(", ")})`);
          }
        }
      }
      const text = [
        `# Commit \u751F\u6210\u4E0A\u4E0B\u6587 (${path7.basename(repoRoot)})`,
        `- \u4ED3\u5E93\uFF1A${repoRoot}`,
        `- \u5206\u652F\uFF1A${status.branch}`,
        `- \u76EE\u6807\u4F1A\u8BDD\uFF1A${targetGroup ? `${targetGroup.title} (${targetGroup.conversationId})` : sessionId || "\u672A\u6307\u5B9A"}`,
        `- \u76EE\u6807\u6587\u4EF6 (${targetFiles.length})\uFF1A${targetFiles.join(", ") || "\u65E0"}`,
        ...sharedWarnings.length > 0 ? [`- \u26A0\uFE0F \u591A\u4F1A\u8BDD\u5171\u7528\u6587\u4EF6\u8B66\u544A\uFF1A
  ${sharedWarnings.join("\n  ")}`] : [],
        "",
        rules.source === "history" ? "## \u53C2\u8003\u7684\u5386\u53F2\u63D0\u4EA4" : "## \u751F\u6548\u7684\u63D0\u4EA4\u89C4\u5219",
        rules.rawExcerpt || "(\u9879\u76EE\u672A\u53D1\u73B0 AGENTS.md\uFF0C\u9ED8\u8BA4\u4F7F\u7528 Conventional Commits \u89C4\u8303)",
        "",
        "## \u53D8\u66F4 Diff",
        "```diff",
        diff,
        "```"
      ].join("\n");
      return {
        content: [{ type: "text", text }],
        structuredContent: {
          repoRoot,
          branch: status.branch,
          sessionId: targetGroup?.conversationId ?? sessionId ?? null,
          sessionTitle: targetGroup?.title ?? null,
          files: targetFiles,
          sharedWarnings,
          commitRules: rules,
          diff
        }
      };
    }
    if (name === "set_commit_draft") {
      const message = typeof rawArgs.message === "string" ? rawArgs.message.trim() : "";
      if (!message) {
        return { isError: true, content: [{ type: "text", text: "\u8349\u7A3F\u5185\u5BB9 message \u4E0D\u80FD\u4E3A\u7A7A\u3002" }] };
      }
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : void 0;
      const reply = {
        message,
        requestId: typeof rawArgs.requestId === "string" ? rawArgs.requestId : void 0,
        stagedOnly: rawArgs.stagedOnly === true,
        targetSessionId: sessionId,
        files,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        source: "ai"
      };
      if (reply.requestId) {
        store.saveDraftReply(repoRoot, reply);
        return { content: [{ type: "text", text: "\u8349\u7A3F\u5DF2\u8FD4\u56DE\u8BF7\u6C42\u9762\u677F" }], structuredContent: { draft: reply } };
      }
      store.saveDraft(repoRoot, reply);
      const panelData = await buildPanelData(store, {
        repoPath: repoRoot,
        tab: "changes",
        persistSelection: false,
        ctx
      });
      return {
        content: [
          {
            type: "text",
            text: `\u5DF2\u5C06 Commit \u8349\u7A3F\u5199\u5165\u4FA7\u8FB9\u680F\u9762\u677F\uFF1A

${message}`
          }
        ],
        structuredContent: panelData
      };
    }
    if (name === "app_generate_ai_draft") {
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, void 0, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id)
      );
      let targetGroup;
      let targetFiles = explicitFiles;
      if (targetFiles.length === 0 && sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
        targetFiles = targetGroup ? targetGroup.files.map((f) => f.path) : [];
      } else if (targetFiles.length === 0) {
        const staged = status.files.filter((f) => f.staged).map((f) => f.path);
        const currentGroup = groups.find((g) => g.isCurrent);
        if (staged.length > 0) {
          targetFiles = staged;
        } else if (currentGroup && currentGroup.files.length > 0) {
          targetGroup = currentGroup;
          targetFiles = currentGroup.files.map((f) => f.path);
        } else {
          targetFiles = status.files.map((f) => f.path);
        }
      } else if (sessionId) {
        targetGroup = groups.find((g) => g.conversationId === sessionId);
      }
      if (targetFiles.length === 0) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u5F53\u524D\u6CA1\u6709\u53EF\u4F9B\u751F\u6210 Commit \u7684\u672A\u63D0\u4EA4\u6539\u52A8\u3002" }]
        };
      }
      const prefs = store.getPrefs();
      const mode = prefs.generationMode ?? "auto";
      if (rawArgs.generationMode !== void 0 && rawArgs.generationMode !== mode || mode === "openai" && rawArgs.openaiBaseUrl !== void 0 && rawArgs.openaiBaseUrl !== prefs.openaiBaseUrl) {
        throw new Error("\u751F\u6210\u8BBE\u7F6E\u5DF2\u5728\u5176\u4ED6\u9762\u677F\u66F4\u6539\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
      }
      const rules = await resolveRulesForRepo(repoRoot, targetFiles, prefs);
      const diff = ctx.selectedDiff ?? await getFilesCombinedDiff(repoRoot, targetFiles, 14 * 1024, rawArgs.stagedOnly === true);
      const aiRes = await generateAiCommitDraft({
        repoRoot,
        branch: status.branch,
        files: targetFiles,
        commitRules: rules,
        diff,
        sessionTitle: targetGroup && !targetGroup.isUnassigned ? targetGroup.title : void 0
      }, {
        mode,
        cliModel: mode === "cli" ? prefs.cliModel : void 0,
        openai: mode === "openai" && prefs.openaiBaseUrl && prefs.openaiModel ? {
          baseUrl: prefs.openaiBaseUrl,
          model: prefs.openaiModel,
          apiKey: store.getOpenaiKey(prefs.openaiBaseUrl)
        } : void 0
      });
      if (aiRes.ok) {
        const draft = {
          message: aiRes.message,
          requestId: typeof rawArgs.requestId === "string" ? rawArgs.requestId : void 0,
          stagedOnly: rawArgs.stagedOnly === true,
          targetSessionId: sessionId,
          files: targetFiles,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          source: "ai"
        };
        if (!draft.requestId) store.saveDraft(repoRoot, draft);
        return {
          content: [{ type: "text", text: aiRes.message }],
          structuredContent: {
            ok: true,
            draft,
            model: aiRes.model,
            provider: aiRes.provider
          }
        };
      }
      return {
        content: [{ type: "text", text: aiRes.reason }],
        structuredContent: {
          ok: false,
          reason: aiRes.reason,
          repoRoot,
          targetFiles,
          sessionId: sessionId ?? null
        }
      };
    }
    if (name === "app_save_draft") {
      const message = typeof rawArgs.message === "string" ? rawArgs.message : "";
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : void 0;
      let updatedAt = null;
      if (!message.trim()) {
        store.saveDraft(repoRoot, null);
      } else {
        updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        store.saveDraft(repoRoot, {
          message,
          stagedOnly: rawArgs.stagedOnly === true,
          targetSessionId: sessionId,
          files,
          updatedAt,
          source: "user"
        });
      }
      return {
        content: [{ type: "text", text: updatedAt ? "\u8349\u7A3F\u5DF2\u4FDD\u5B58" : "\u8349\u7A3F\u5DF2\u6E05\u7A7A" }],
        structuredContent: { ok: true, updatedAt }
      };
    }
    if (name === "app_generate_fast_draft") {
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const status = await getRepoStatus(repoRoot);
      const activeConvId = getActiveConversationId(store, void 0, ctx);
      const groups = await store.buildSessionGroups(
        repoRoot,
        status.files,
        activeConvId,
        (id) => fetchConversationTitle(id)
      );
      let group;
      if (sessionId) {
        group = groups.find((g) => g.conversationId === sessionId);
      } else if (explicitFiles.length > 0) {
        const matchingGroups = groups.filter(
          (g) => !g.isUnassigned && explicitFiles.every((filePath) => g.files.some((f) => f.path === filePath))
        );
        if (matchingGroups.length === 1) {
          group = matchingGroups[0];
        } else {
          const currentGroup = matchingGroups.find((g) => g.isCurrent);
          if (currentGroup) {
            group = currentGroup;
          }
        }
      } else {
        group = groups.find((g) => g.isCurrent) ?? groups[0];
      }
      const fileSet = new Set(
        explicitFiles.length > 0 ? explicitFiles : group ? group.files.map((f) => f.path) : status.files.map((f) => f.path)
      );
      const selectedEntries = status.files.filter((f) => fileSet.has(f.path)).map(
        (file) => rawArgs.stagedOnly === true ? { ...file, unstaged: false, workTreeStatus: " ", statusCode: file.indexStatus } : file
      );
      const rules = await resolveRulesForRepo(repoRoot, Array.from(fileSet), store.getPrefs());
      const draftMessage = generateRuleBasedDraft(selectedEntries, rules, {
        title: group && !group.isUnassigned ? group.title : void 0,
        userInput: group?.subtitle,
        branch: status.branch
      });
      const draft = {
        message: draftMessage,
        stagedOnly: rawArgs.stagedOnly === true,
        targetSessionId: sessionId ?? (group && !group.isUnassigned ? group.conversationId : void 0),
        files: Array.from(fileSet),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        source: "rule"
      };
      store.saveDraft(repoRoot, draft);
      return {
        content: [{ type: "text", text: draftMessage }],
        structuredContent: { draft, commitRules: rules }
      };
    }
    if (name === "git_commit") {
      const message = typeof rawArgs.message === "string" ? rawArgs.message : "";
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId.trim() : void 0;
      const explicitFiles = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string" && x.trim().length > 0) : [];
      const stageAllFlag = rawArgs.stageAll === true;
      const amend = rawArgs.amend === true;
      let filesToCommit = explicitFiles;
      if (filesToCommit.length === 0 && sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId, ctx);
        filesToCommit = resolved.files;
        if (filesToCommit.length === 0) {
          return {
            isError: true,
            content: [{ type: "text", text: `\u4F1A\u8BDD ${sessionId} \u5F53\u524D\u6CA1\u6709\u53EF\u63D0\u4EA4\u7684\u672A\u63D0\u4EA4\u6539\u52A8\u3002` }]
          };
        }
      }
      const prefs = store.getPrefs();
      const expectedStaged = Array.isArray(rawArgs.expectedStaged) ? rawArgs.expectedStaged.map(String) : void 0;
      const rules = resolveCommitRules(repoRoot, expectedStaged ?? filesToCommit, prefs);
      const requestedTrailer = typeof rawArgs.includeSessionTrailer === "boolean" ? rawArgs.includeSessionTrailer : prefs.includeSessionTrailer && rules.allowSessionTrailer;
      const wantTrailer = requestedTrailer && (rules.source !== "global" || rules.allowSessionTrailer);
      const trailerId = wantTrailer && sessionId && sessionId !== "unassigned" ? sessionId : wantTrailer && !sessionId ? getActiveConversationId(store, void 0, ctx) ?? void 0 : void 0;
      const result = await commitFiles(repoRoot, {
        message,
        files: filesToCommit.length > 0 ? filesToCommit : void 0,
        stageAll: stageAllFlag,
        expectedStaged,
        amend,
        sessionTrailer: trailerId
      });
      store.saveDraft(repoRoot, null);
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: `\u63D0\u4EA4\u6210\u529F [${result.shortHash}] ${result.subject}\uFF08\u5171 ${result.committedFiles.length} \u4E2A\u6587\u4EF6\uFF09`
          }
        ],
        structuredContent: {
          commit: result,
          panelData
        }
      };
    }
    if (name === "git_stage") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      if (rawArgs.all === true) {
        await stageAll(repoRoot);
      } else if (files.length > 0) {
        await stageFiles(repoRoot, files);
      } else if (sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId, ctx);
        await stageFiles(repoRoot, resolved.files);
      } else {
        return { isError: true, content: [{ type: "text", text: "\u8BF7\u63D0\u4F9B files\u3001sessionId \u6216 all: true\u3002" }] };
      }
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: "\u6682\u5B58\u5B8C\u6210\u3002" }],
        structuredContent: { panelData }
      };
    }
    if (name === "git_unstage") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const sessionId = typeof rawArgs.sessionId === "string" ? rawArgs.sessionId : void 0;
      if (rawArgs.all === true) {
        await unstageAll(repoRoot);
      } else if (files.length > 0) {
        await unstageFiles(repoRoot, files);
      } else if (sessionId) {
        const resolved = await resolveFilesForSession(store, repoRoot, sessionId, ctx);
        await unstageFiles(repoRoot, resolved.files);
      } else {
        return { isError: true, content: [{ type: "text", text: "\u8BF7\u63D0\u4F9B files\u3001sessionId \u6216 all: true\u3002" }] };
      }
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: "\u5DF2\u53D6\u6D88\u6682\u5B58\u3002" }],
        structuredContent: { panelData }
      };
    }
    if (name === "git_branch") {
      const action = String(rawArgs.action ?? "list");
      const branchName = typeof rawArgs.name === "string" ? rawArgs.name : "";
      if (action === "checkout") {
        await checkoutBranch(repoRoot, branchName, false);
      } else if (action === "create") {
        await checkoutBranch(repoRoot, branchName, true);
      } else if (action === "delete") {
        if (rawArgs.confirm !== true) {
          return {
            isError: true,
            content: [{ type: "text", text: "\u5220\u9664\u5206\u652F\u9700\u8981\u663E\u5F0F\u4F20\u5165 confirm: true\u3002" }]
          };
        }
        try {
          await deleteBranch(repoRoot, branchName, rawArgs.force === true);
        } catch (err) {
          if (err instanceof BranchNotMergedError) {
            return {
              isError: true,
              content: [{ type: "text", text: err.message }],
              structuredContent: { code: err.code, branch: err.branch, unmerged: true }
            };
          }
          throw err;
        }
      }
      const branches = await listBranches(repoRoot);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      const text = action === "list" ? branches.map((b) => `${b.current ? "* " : "  "}${b.name}`).join("\n") : `\u5206\u652F\u64CD\u4F5C (${action} ${branchName}) \u5DF2\u5B8C\u6210\u3002`;
      return {
        content: [{ type: "text", text }],
        structuredContent: { branches, panelData }
      };
    }
    if (name === "git_sync") {
      const action = String(rawArgs.action ?? "fetch");
      let output = "";
      if (action === "fetch") output = await fetchRemote(repoRoot);
      else if (action === "pull") output = await pullRemote(repoRoot);
      else if (action === "push") output = await pushRemote(repoRoot, rawArgs.setUpstream === true);
      else return { isError: true, content: [{ type: "text", text: `\u4E0D\u652F\u6301\u7684\u540C\u6B65\u52A8\u4F5C\uFF1A${action}` }] };
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: output }],
        structuredContent: { message: output, panelData }
      };
    }
    if (name === "git_stash") {
      const action = String(rawArgs.action ?? "list");
      let output = "";
      if (action === "push") {
        output = await pushStash(
          repoRoot,
          typeof rawArgs.message === "string" ? rawArgs.message : void 0,
          rawArgs.includeUntracked !== false
        );
      } else if (action === "pop") {
        output = await popStash(repoRoot, typeof rawArgs.ref === "string" ? rawArgs.ref : "stash@{0}");
      } else if (action === "drop") {
        output = await dropStash(repoRoot, String(rawArgs.ref ?? ""));
      }
      const stashes = await listStashes(repoRoot);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: action === "list" ? stashes.length > 0 ? stashes.map((s) => `${s.ref}: ${s.message}`).join("\n") : "\u5F53\u524D\u6CA1\u6709 Stash \u8BB0\u5F55\u3002" : output
          }
        ],
        structuredContent: { stashes, message: output, panelData }
      };
    }
    if (name === "git_log") {
      const limit = typeof rawArgs.limit === "number" ? rawArgs.limit : 25;
      const logs = await getLog(repoRoot, limit);
      const text = logs.length > 0 ? logs.map(
        (l) => `${l.shortHash} ${l.subject} (${l.author}, ${l.date})${l.sessionId ? ` [session:${l.sessionId.slice(0, 8)}]` : ""}`
      ).join("\n") : "\u6682\u65E0\u63D0\u4EA4\u5386\u53F2\u3002";
      return {
        content: [{ type: "text", text }],
        structuredContent: { logs }
      };
    }
    if (name === "app_file_diff") {
      const filePath = String(rawArgs.filePath ?? "");
      const staged = rawArgs.staged === true;
      const diff = await getFileDiff(repoRoot, filePath, { staged });
      return {
        content: [{ type: "text", text: diff }],
        structuredContent: { filePath, staged, diff }
      };
    }
    if (name === "app_commit_detail") {
      const hash = String(rawArgs.hash ?? "");
      const detail = await getCommitDetail(repoRoot, hash);
      return {
        content: [{ type: "text", text: detail }],
        structuredContent: { hash, detail }
      };
    }
    if (name === "app_revert_commit") {
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u8FD8\u539F\u63D0\u4EA4\u9700\u8981\u663E\u5F0F\u786E\u8BA4\uFF08confirm: true\uFF09\uFF0C\u672C\u6B21\u672A\u6267\u884C\u3002" }]
        };
      }
      const hash = String(rawArgs.hash ?? "");
      const result = await revertCommit(repoRoot, hash);
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: `\u5DF2\u8FD8\u539F ${hash.slice(0, 7)} \u2192 \u65B0\u63D0\u4EA4 [${result.shortHash}] ${result.subject}`
          }
        ],
        structuredContent: { ...result, panelData }
      };
    }
    if (name === "app_reset_commit") {
      const mode = rawArgs.mode === "soft" || rawArgs.mode === "hard" ? rawArgs.mode : "mixed";
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u91CD\u7F6E\u5206\u652F\u9700\u8981\u663E\u5F0F\u786E\u8BA4\uFF08confirm: true\uFF09\uFF0C\u672C\u6B21\u672A\u6267\u884C\u3002" }]
        };
      }
      if (mode === "hard" && rawArgs.confirmHard !== true) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "hard \u91CD\u7F6E\u4F1A\u4E22\u5F03\u672A\u63D0\u4EA4\u7684\u6539\u52A8\uFF0C\u9700\u8981 confirmHard: true\uFF08\u5148\u8BA9\u7528\u6237\u770B\u5230\u5C06\u88AB\u4E22\u5F03\u7684\u6587\u4EF6\u5217\u8868\uFF09\u3002"
            }
          ]
        };
      }
      const hash = String(rawArgs.hash ?? "");
      const result = await resetToCommit(repoRoot, hash, mode, Array.isArray(rawArgs.expectedLoss) ? rawArgs.expectedLoss.map(String) : void 0);
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      const lost = result.lostFiles.length > 0 ? `\uFF0C\u4E22\u5F03\u4E86 ${result.lostFiles.length} \u4E2A\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u6539\u52A8` : "";
      return {
        content: [
          { type: "text", text: `\u5DF2\u5C06 ${mode} \u91CD\u7F6E\u5230 ${result.shortHash}${lost}\u3002` }
        ],
        structuredContent: { ...result, mode, panelData }
      };
    }
    if (name === "app_preview_reset") {
      const hash = String(rawArgs.hash ?? "");
      const preview = await previewResetLoss(repoRoot, hash);
      return {
        content: [
          {
            type: "text",
            text: preview.collisions.length > 0 ? "\u786C\u91CD\u7F6E\u5DF2\u963B\u6B62\uFF0C\u5B58\u5728\u8DEF\u5F84\u51B2\u7A81\uFF1A" + preview.collisions.join("\u3001") : preview.files.length > 0 ? `hard \u91CD\u7F6E\u4F1A\u4E22\u5F03\u8FD9\u4E9B\u6587\u4EF6\u7684\u672A\u63D0\u4EA4\u6539\u52A8\uFF1A${preview.files.join("\u3001")}` : "hard \u91CD\u7F6E\u4E0D\u4F1A\u4E22\u5F03\u4EFB\u4F55\u672A\u63D0\u4EA4\u7684\u6539\u52A8\u3002"
          }
        ],
        structuredContent: { hash, ...preview }
      };
    }
    if (name === "app_create_tag") {
      if (rawArgs.confirm !== true) {
        return {
          isError: true,
          content: [{ type: "text", text: "\u521B\u5EFA\u6807\u7B7E\u9700\u8981\u663E\u5F0F\u786E\u8BA4\uFF08confirm: true\uFF09\uFF0C\u672C\u6B21\u672A\u6267\u884C\u3002" }]
        };
      }
      const name_ = String(rawArgs.name ?? "");
      const hash = String(rawArgs.hash ?? "");
      const message = typeof rawArgs.message === "string" ? rawArgs.message : void 0;
      const result = await createTag(repoRoot, name_, hash, { message });
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: `\u5DF2\u521B\u5EFA${message?.trim() ? "\u9644\u6CE8" : "\u8F7B\u91CF"}\u6807\u7B7E ${result.name} \u2192 ${result.shortHash}`
          }
        ],
        structuredContent: { ...result, panelData }
      };
    }
    if (name === "app_commit_log") {
      const ref = typeof rawArgs.ref === "string" ? rawArgs.ref : void 0;
      const limit = typeof rawArgs.limit === "number" ? rawArgs.limit : 60;
      const skip = typeof rawArgs.skip === "number" ? rawArgs.skip : 0;
      const logs = await getLog(repoRoot, limit, { ref, skip });
      return {
        content: [
          { type: "text", text: logs.length > 0 ? `\u5DF2\u8BFB\u53D6 ${logs.length} \u6761\u63D0\u4EA4` : "\u8BE5\u5F15\u7528\u4E0B\u6CA1\u6709\u63D0\u4EA4\u3002" }
        ],
        structuredContent: { ref: ref ?? "HEAD", logs }
      };
    }
    if (name === "app_commit_summary") {
      const hash = String(rawArgs.hash ?? "");
      const summary = await getCommitSummary(repoRoot, hash);
      const text = summary.files.length > 0 ? `[${summary.hash.slice(0, 7)}] ${summary.files.length} \u4E2A\u6587\u4EF6${summary.additions > 0 ? ` +${summary.additions}` : ""}${summary.deletions > 0 ? ` \u2212${summary.deletions}` : ""}${summary.hasBinary ? "\uFF08\u542B\u4E8C\u8FDB\u5236\u6587\u4EF6\uFF09" : ""}${summary.truncated ? "\uFF08\u5217\u8868\u5DF2\u622A\u65AD\uFF09" : ""}` : "\u8BE5\u63D0\u4EA4\u6CA1\u6709\u6587\u4EF6\u53D8\u66F4\u3002";
      return {
        content: [{ type: "text", text }],
        structuredContent: summary
      };
    }
    if (name === "app_commit_file_diff") {
      const hash = String(rawArgs.hash ?? "");
      const filePath = String(rawArgs.filePath ?? "");
      const origPath = typeof rawArgs.origPath === "string" ? rawArgs.origPath : void 0;
      const diff = await getCommitFileDiff(repoRoot, hash, { path: filePath, origPath });
      return {
        content: [{ type: "text", text: diff }],
        structuredContent: { hash, filePath, origPath: origPath ?? null, diff }
      };
    }
    if (name === "app_discard_files") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const side = rawArgs.side === "all" ? "all" : "worktree";
      await discardFiles(repoRoot, files, { side });
      await syncRepoTrackingAfterGitWrite(store, repoRoot).catch(() => void 0);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [
          {
            type: "text",
            text: side === "all" ? `\u5DF2\u653E\u5F03 ${files.length} \u4E2A\u6587\u4EF6\u7684\u5DE5\u4F5C\u533A\u4E0E\u6682\u5B58\u533A\u6539\u52A8\u3002` : `\u5DF2\u653E\u5F03 ${files.length} \u4E2A\u6587\u4EF6\u7684\u5DE5\u4F5C\u533A\u6539\u52A8\uFF08\u6682\u5B58\u533A\u5FEB\u7167\u4FDD\u7559\uFF09\u3002`
          }
        ],
        structuredContent: { panelData, side }
      };
    }
    if (name === "app_reassign_files") {
      const files = Array.isArray(rawArgs.files) ? rawArgs.files.filter((x) => typeof x === "string") : [];
      const targetSessionId = rawArgs.targetSessionId === null || rawArgs.targetSessionId === "" ? null : typeof rawArgs.targetSessionId === "string" ? rawArgs.targetSessionId : null;
      store.reassignFilesToSession(repoRoot, files, targetSessionId);
      const panelData = await buildPanelData(store, { repoPath: repoRoot, ctx });
      return {
        content: [{ type: "text", text: "\u5DF2\u66F4\u65B0\u6587\u4EF6\u4F1A\u8BDD\u5F52\u5C5E\u3002" }],
        structuredContent: { panelData }
      };
    }
    return {
      isError: true,
      content: [{ type: "text", text: `\u672A\u77E5\u5DE5\u5177\uFF1A${name}` }]
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      isError: true,
      content: [{ type: "text", text: `\u64CD\u4F5C\u5931\u8D25\uFF1A${msg}` }]
    };
  }
}

// src/server/index.ts
var __filename = fileURLToPath3(import.meta.url);
var __dirname = path8.dirname(__filename);
var PLUGIN_ROOT = path8.resolve(__dirname, "..");
function parseCliArgs(argv) {
  let dataDir;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--data_dir=")) {
      dataDir = arg.slice("--data_dir=".length);
    } else if (arg === "--data_dir" && argv[i + 1]) {
      dataDir = argv[i + 1];
      i += 1;
    }
  }
  return { dataDir };
}
function readAppHtml() {
  const customPath = process.env.AGY_GIT_APP_HTML;
  const htmlPath = customPath && customPath.trim() ? customPath : path8.join(PLUGIN_ROOT, "dist", "app.html");
  if (!fs8.existsSync(htmlPath)) {
    throw new Error(`UI \u8D44\u6E90\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${htmlPath}\uFF08\u8BF7\u5148\u6267\u884C npm run build\uFF09`);
  }
  return fs8.readFileSync(htmlPath, "utf8");
}
function readPluginVersion() {
  try {
    const manifestPath = path8.join(PLUGIN_ROOT, "plugin.json");
    const parsed = JSON.parse(fs8.readFileSync(manifestPath, "utf8"));
    if (parsed.version?.trim()) return parsed.version.trim();
  } catch {
  }
  return "0.3.0";
}
async function startServer() {
  const { dataDir } = parseCliArgs(process.argv.slice(2));
  const store = new PluginStore(dataDir);
  const serverStartedAt = Date.now();
  await reconcileRestartFlag(store, serverStartedAt, { pluginRoot: PLUGIN_ROOT }).catch(() => void 0);
  const server = new Server(
    { name: "agy-git", version: readPluginVersion() },
    {
      capabilities: {
        tools: {},
        resources: {}
      }
    }
  );
  const refreshClientRoots = async () => {
    if (!server.getClientCapabilities()?.roots) return [];
    try {
      const { roots } = await server.listRoots(void 0, { timeout: 300 });
      return roots.map((r) => decodeFileUri(r.uri)).filter((p) => Boolean(p));
    } catch {
      return [];
    }
  };
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: TOOL_DEFINITIONS
    };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const name = request.params.name;
    const args = request.params.arguments ?? {};
    const metaCtx = extractContextFromMeta(
      request.params._meta
    );
    const noRepoTools = /* @__PURE__ */ new Set(["app_check_update", "app_apply_update", "app_restart_server", "app_test_openai"]);
    const needsRoots = !noRepoTools.has(name) && args.repoPath === void 0 && args.contextOnly !== true && metaCtx.metaWorkspacePaths.length === 0;
    let restartRequested = false;
    const ctx = {
      ...metaCtx,
      roots: needsRoots ? await refreshClientRoots() : [],
      updaterOptions: { pluginRoot: PLUGIN_ROOT },
      requestRestart: () => {
        restartRequested = true;
      }
    };
    const result = await handleToolCall(store, name, args, ctx);
    if (restartRequested) {
      const timer = setTimeout(() => process.exit(0), 250);
      timer.unref();
    }
    return result;
  });
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: APP_URI,
          name: "Git \u4F1A\u8BDD\u7BA1\u7406\u9762\u677F",
          description: "Antigravity Git \u4F1A\u8BDD\u7BA1\u7406\u4E0E AGENTS.md Commit \u751F\u6210\u5668\u754C\u9762",
          mimeType: APP_MIME_TYPE,
          _meta: {
            ui: {
              prefersBorder: false
            }
          }
        }
      ]
    };
  });
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri !== APP_URI) {
      throw new Error(`\u672A\u77E5\u8D44\u6E90 URI\uFF1A${request.params.uri}`);
    }
    const html = readAppHtml();
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME_TYPE,
          text: html,
          _meta: {
            ui: {
              prefersBorder: false
            }
          }
        }
      ]
    };
  });
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
startServer().catch((err) => {
  console.error("[agy-git] Fatal server error:", err);
  process.exit(1);
});
