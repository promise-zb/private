import logo from '@/assets/logo.png';
import { adminLogin, readAdminToken, saveAdminToken } from '@/api/adminAuth';
import { useT } from '@packages/i18n';
import { message, Button, Form, Input, Checkbox, Image, Typography } from 'antd';
import { useEffect } from 'react';
import './index.scss';

function Singin() {
  const { t } = useT('login');

  useEffect(() => {
    if (readAdminToken()) window.location.replace('/admin/console');
  }, []);

  const onFinish = async (values: { username: string; password: string; remember?: boolean }) => {
    const hide = message.loading({ content: t('signin.loading'), key: 'login' });
    try {
      const token = await adminLogin(values.username.trim(), values.password);
      saveAdminToken(token, values.remember !== false);
      hide();
      message.success({ content: t('signin.success'), key: 'login' });
      window.location.assign('/admin/console');
    } catch (error) {
      hide();
      message.error(error instanceof Error ? error.message : t('signin.failed'));
    }
  };

  return (
    <div className="login-page login-page--singin">
      <div className="login-glass-card">
        <div className="login-brand">
          <Image src={logo} alt="" width={56} height={56} preview={false} />
          <Typography.Title level={4} className="login-brand-title">
            {t('signin.welcome')}
          </Typography.Title>
        </div>
        <Form layout="vertical" onFinish={onFinish} initialValues={{ remember: true }}>
          <Form.Item
            name="username"
            label={t('signin.username')}
            rules={[{ required: true, message: t('signin.usernameRequired') }]}
          >
            <Input placeholder={t('signin.usernamePlaceholder')} autoComplete="username" />
          </Form.Item>
          <Form.Item
            name="password"
            label={t('signin.password')}
            rules={[{ required: true, message: t('signin.passwordRequired') }]}
          >
            <Input.Password placeholder={t('signin.passwordPlaceholder')} autoComplete="current-password" />
          </Form.Item>
          <Form.Item name="remember" valuePropName="checked">
            <Checkbox>{t('signin.remember')}</Checkbox>
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" size="large" block>
              {t('signin.submit')}
            </Button>
          </Form.Item>
        </Form>
      </div>
    </div>
  );
}

export default Singin;
