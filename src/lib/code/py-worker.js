/* eslint-disable */
// @ts-nocheck
// Runs Python inside the sandbox, with Pyodide: Python itself, made for browsers. Sent there
// as text, see sandbox.ts: nothing from the app can be used here.
const post = self.postMessage.bind(self);
const say = (k, v) => post({ t: 'out', k, v: String(v).slice(0, 20000) });
// what the code prints, up to a point; mistakes and answers always show
let printed = 0;
let max = 500;
const print = (k, v) => {
	if (++printed <= max) say(k, v);
	else if (printed === max + 1) say('info', 'More was printed. It’s left out here.');
};

const SETUP = `
import sys, traceback
G = {'__name__': '__main__'}
exec('''
from typing import *
from collections import *
from functools import *
from itertools import *
from heapq import *
from bisect import *
from math import inf, gcd, sqrt, ceil, floor, comb, factorial, log, log2, pi
import collections, functools, itertools, heapq, bisect, math, random, re, string, operator

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next
    def __repr__(self):
        out, node = [], self
        while node and len(out) < 100:
            out.append(str(node.val))
            node = node.next
        return ' -> '.join(out)

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
    def __repr__(self):
        if not self.left and not self.right:
            return f'TreeNode({self.val!r})'
        return f'TreeNode({self.val!r}, {self.left!r}, {self.right!r})'
''', G)

def run_it(src, line):
    try:
        if line:
            try:
                code = compile(src, 'line', 'eval')
            except SyntaxError:
                exec(compile(src, 'line', 'exec'), G)
                return None
            value = eval(code, G)
            if value is None:
                return None
            G['_'] = value
            return repr(value)
        exec(compile(src, 'code', 'exec'), G)
    except SystemExit:
        pass
    except BaseException as e:
        name = type(e).__name__
        if isinstance(e, SyntaxError):
            where = e.lineno
        else:
            own = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == 'code']
            where = own[-1] if own else None
        text = e.msg if isinstance(e, SyntaxError) else str(e)
        sys.stdout.flush()
        print(name + (': ' + text if text else '') + (f' (line {where})' if where and not (line and isinstance(e, SyntaxError)) else ''), file=sys.stderr)
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
run_it
`;

let py, run;
self.onmessage = async ({ data }) => {
	printed = 0;
	max = data.max;
	try {
		if (!py) {
			say('info', 'Getting Python ready. The first time takes a moment…');
			const { loadPyodide } = await import(data.lib + 'pyodide.mjs');
			py = await loadPyodide({ indexURL: data.lib });
			py.setStdout({ batched: (s) => print('out', s) });
			py.setStderr({ batched: (s) => print('err', s) });
			run = py.runPython(SETUP);
		}
		// numpy and the like come from the same place, if the code asks for them
		if (/^\s*(?:import|from)\s/m.test(data.code))
			await py
				.loadPackagesFromImports(data.code, { messageCallback() {}, errorCallback() {} })
				.catch(() => {});
		post({ t: 'ready' });
		const value = run(data.code, data.t !== 'run');
		if (value !== undefined && value !== null) say('value', value);
	} catch (e) {
		say('err', py ? e.message : 'Python could not be loaded. Check your connection and try again.');
	}
	post({ t: 'done' });
};
