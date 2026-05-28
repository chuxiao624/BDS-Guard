<template>
  <div class="login-shell">
    <button class="theme-toggle" type="button" :title="theme.isDark ? '切到亮色' : '切到暗色'" @click="theme.toggle()">
      <i :class="['ti', theme.isDark ? 'ti-sun' : 'ti-moon']" />
    </button>

    <div class="card">
      <div class="logo">B</div>
      <h1>BDS Guard</h1>
      <div class="sub">登录以管理服务器</div>

      <NForm
        ref="formRef"
        :model="form"
        :rules="rules"
        size="medium"
        label-placement="top"
        :show-label="false"
        @submit.prevent="onSubmit"
      >
        <NFormItem path="username">
          <NInput
            v-model:value="form.username"
            placeholder="账号"
            :disabled="!canLogin"
            autocomplete="username"
            autofocus
            @keydown.enter.prevent="onSubmit"
          />
        </NFormItem>
        <NFormItem path="password">
          <NInput
            v-model:value="form.password"
            type="password"
            show-password-on="click"
            placeholder="密码"
            :disabled="!canLogin"
            autocomplete="current-password"
            @keydown.enter.prevent="onSubmit"
          />
        </NFormItem>
        <NButton
          type="primary"
          attr-type="submit"
          :loading="submitting"
          :disabled="!canLogin"
          block
          strong
          @click="onSubmit"
        >
          登&nbsp;录
        </NButton>
      </NForm>

      <div v-if="hint" class="hint" :class="hintKind">{{ hint }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  type FormInst,
  type FormRules,
} from 'naive-ui';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import { toast } from '@/utils/toast';

const router = useRouter();
const auth = useAuthStore();
const theme = useThemeStore();

const formRef = ref<FormInst | null>(null);
const form = reactive({ username: '', password: '' });
const rules: FormRules = {
  username: { required: true, message: '请输入账号', trigger: 'blur' },
  password: { required: true, message: '请输入密码', trigger: 'blur' },
};

const submitting = ref(false);
const hint = ref('');
const hintKind = ref<'error' | 'warn'>('error');
const canLogin = computed(() => auth.hasAuth);

onMounted(async () => {
  if (!auth.checked) await auth.probe();
  if (auth.ok && !auth.authRequired) {
    router.replace('/');
    return;
  }
  if (auth.ok) {
    router.replace('/');
    return;
  }
  if (!auth.hasAuth) {
    if (auth.hasToken) {
      hint.value = '当前未启用账号密码登录。请用 URL 加 ?token=xxx 访问。';
    } else {
      hint.value = '当前未启用任何认证，可直接访问主页。';
    }
    hintKind.value = 'warn';
  }
});

async function onSubmit() {
  if (!canLogin.value) return;
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  submitting.value = true;
  hint.value = '';
  try {
    await auth.login(form.username, form.password);
    toast('登录成功');
    const redirect = (router.currentRoute.value.query.redirect as string) || '/';
    router.replace(redirect);
  } catch (e: unknown) {
    const status = (e as { status?: number }).status;
    if (status === 401) hint.value = '账号或密码错误';
    else if (status === 503) {
      hint.value = '服务端未配置账号密码';
      hintKind.value = 'warn';
    } else hint.value = '登录失败：' + (e as Error).message;
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.login-shell {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--bg);
}

.theme-toggle {
  position: fixed;
  top: 16px;
  right: 16px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  transition: color .15s, border-color .15s;
}
.theme-toggle:hover {
  color: var(--text);
  border-color: var(--border2);
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 32px 30px 28px;
  width: 100%;
  max-width: 340px;
  box-shadow: 0 6px 28px rgba(0, 0, 0, .04);
}

.logo {
  width: 46px;
  height: 46px;
  background: var(--accent);
  border-radius: 11px;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 22px;
  margin: 0 auto 14px;
}

h1 {
  font-size: 18px;
  text-align: center;
  margin-bottom: 4px;
  font-weight: 700;
  letter-spacing: -.3px;
}
.sub {
  font-size: 12px;
  color: var(--text3);
  text-align: center;
  margin-bottom: 24px;
}

.hint {
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  line-height: 1.5;
  background: var(--red-bg);
  color: var(--red-text);
}
.hint.warn {
  background: var(--amber-bg);
  color: var(--amber-text);
}
</style>
