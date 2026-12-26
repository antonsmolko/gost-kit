---
'@gost-kit/common': minor
'@gost-kit/svelte': patch
---

Register `AppAction<RouteName>` and `appReducer` under `app` to dispatch
`app/NavigateAction` from UI components. Navigation uses the existing
`NavigateEffect` adapter and requires no additional state.
