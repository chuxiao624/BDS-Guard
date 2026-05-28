<template>
  <RouterView />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router';
import { useMessage } from 'naive-ui';
import { setToast } from '@/utils/toast';

const message = useMessage();
setToast((msg, kind = 'success') => {
  switch (kind) {
    case 'error': message.error(msg); break;
    case 'warning': message.warning(msg); break;
    case 'info': message.info(msg); break;
    default: message.success(msg);
  }
});
</script>
