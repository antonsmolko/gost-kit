<script lang="ts">
  import { useRetry } from '@gost-kit/svelte';
  import { loadUser } from './features/user/data/api/load-user';
  import { rootStore } from './store/root';
  import { userPresenter } from './features/user/ui/user.presenter';

  const root = rootStore();
  const retry = useRetry(loadUser);
  const user = $derived(root.state.user);
  const viewState = $derived(
    userPresenter({
      state: user,
      remaining: retry.remaining,
    }),
  );

  const handleInput = (email: string) => {
    void root.dispatch('users/SetEmailAction', { email });
  };

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();

    await root.dispatch('users/LoadAction');
  };
</script>

<form onsubmit={handleSubmit}>
  <label for="email">Email</label>
  <input
    id="email"
    type="email"
    required
    value={viewState.email}
    disabled={viewState.isLoading}
    oninput={(event) => {
      return handleInput(event.currentTarget.value);
    }}
    aria-describedby="email-hint email-error"
  />
  <p id="email-error" aria-live="polite">{viewState.emailError}</p>
  <p id="email-hint">
    Use invalid@example.test for a field error or error@example.test for a
    failed request. Use limit@example.test for a 60-second wait.
  </p>
  <button type="submit" disabled={viewState.submitDisabled}
    >{viewState.submitLabel}</button
  >
</form>

<p>Email in state: {viewState.email}</p>
<p role="status">Status: {viewState.status}</p>
{#if viewState.hasLoadedUser}
  <section aria-label="Loaded user">
    <h2>{viewState.loadedUserName}</h2>
    <p>Loaded email: {viewState.loadedUserEmail}</p>
  </section>
{/if}

<style>
  label {
    display: block;
    margin-bottom: 6px;
    font-weight: 600;
  }
  input {
    box-sizing: border-box;
    width: 100%;
    padding: 10px;
    font: inherit;
    border: 1px solid #9aa5b5;
    border-radius: 4px;
  }
  #email-hint {
    color: #536071;
    font-size: 14px;
  }
  section {
    border-top: 1px solid #d8dee7;
    margin-top: 20px;
  }
</style>
