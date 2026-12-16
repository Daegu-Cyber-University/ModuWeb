import js from '@eslint/js';
import globals from 'globals';

// ESLint flat config — 규칙은 ESLint 8 시절 .eslintrc.json과 같다
export default [
	js.configs.recommended,
	{
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: {
				...globals.browser,
				...globals.es2021,
				...globals.node,
				...globals.jest,
				__MODUWEB_VERSION_JSON__: 'readonly'
			}
		},
		linterOptions: {
			// ESLint 8은 쓰이지 않는 eslint-disable 주석을 알리지 않았다 — 같은 결과를 유지
			reportUnusedDisableDirectives: 'off'
		},
		rules: {
			'no-var': 'error',
			'prefer-const': 'warn',
			'no-undef': 'error',
			'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
			'no-empty': ['warn', { allowEmptyCatch: true }],
			'no-restricted-syntax': [
				'warn',
				{
					selector: "CallExpression[callee.name='setTimeout']",
					message: 'raw setTimeout 대신 WAT 의 _setTimeout 래퍼를 사용하세요 (타이머 누수 방지).'
				},
				{
					selector: "CallExpression[callee.name='setInterval']",
					message: 'raw setInterval 대신 WAT 의 _setInterval 래퍼를 사용하세요 (타이머 누수 방지).'
				}
			]
		}
	}
];
