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
			// 원시 타이머를 일부러 쓰는 곳은 이유를 적은 eslint-disable 주석으로 표시한다 —
			// 코드가 바뀌어 주석이 쓸모없어지면 오류로 알려 주석이 남아 규칙을 가리지 않게 한다
			reportUnusedDisableDirectives: 'error'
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
