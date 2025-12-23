# Google API 配置指南

## 步骤概览

1. 创建Google Cloud项目
2. 启用Gmail API
3. 配置OAuth同意屏幕
4. 创建OAuth 2.0凭据
5. 获取Firefox扩展ID
6. 配置扩展

---

## 详细步骤

### 步骤 1: 创建Google Cloud项目

1. 访问 [Google Cloud Console](https://console.cloud.google.com/)
2. 点击顶部的项目选择器
3. 点击"新建项目"
4. 输入项目名称，例如：`Gmail Multi-Account Reader`
5. 点击"创建"

### 步骤 2: 启用Gmail API

1. 在左侧菜单中，找到"API和服务" -> "库"
2. 搜索"Gmail API"
3. 点击"Gmail API"，然后点击"启用"

### 步骤 3: 配置OAuth同意屏幕

1. 在左侧菜单中，找到"API和服务" -> "OAuth同意屏幕"
2. 选择"外部"用户类型，点击"创建"
3. 填写以下信息：
   - **应用名称**: Gmail Multi-Account Reader
   - **用户支持电子邮件地址**: 你的Gmail地址
   - **应用首页网址**: 留空或填 https://gmail.com
   - **应用隐私政策网址**: 留空
   - **应用服务条款网址**: 留空
   - **已获授权的网域**: 添加 `chrome-extension://`（稍后需要填入具体扩展ID）
   - **开发者联系信息**: 你的Gmail地址
4. 点击"保存并继续"
5. 跳过"范围"和"测试用户"步骤（直接点"保存并继续"）
6. 最后点击"返回控制台"

### 步骤 4: 创建OAuth 2.0凭据

1. 在左侧菜单中，找到"API和服务" -> "凭据"
2. 点击顶部的"+ 创建凭据"
3. 选择"OAuth客户端ID"
4. 应用类型选择：**Chrome应用**
5. 名称：`Gmail Reader Extension`
6. 应用ID：填写你的Firefox扩展ID（见步骤5）
7. 点击"创建"

**重要**: 记下显示的 **客户端ID**（CLIENT_ID）和 **客户端密钥**（CLIENT_SECRET）

### 步骤 5: 获取Firefox扩展ID

#### 方法 1: 临时加载获取ID

1. 打开Firefox，访问 `about:debugging`
2. 点击"此Firefox"
3. 点击"临时载入附加组件"
4. 选择项目中的 `manifest.json` 文件
5. 加载后，扩展会显示一个类似 UUID 的ID，例如：`gmail-reader@mozilla.org`

#### 方法 2: 生成固定ID（推荐）

在 `manifest.json` 中添加浏览器特定的ID：

```json
{
  "browser_specific_settings": {
    "gecko": {
      "id": "gmail-reader@example.com"
    }
  }
}
```

建议使用以下格式生成ID：
- `gmail-reader-{随机字符}@example.com`
- 或使用UUID: `{uuid}@example.com`

### 步骤 6: 配置扩展

1. 创建配置文件 `config.js`：

```javascript
export const CONFIG = {
  CLIENT_ID: '你的客户端ID.apps.googleusercontent.com',
  CLIENT_SECRET: '你的客户端密钥',
  // 注意：Firefox使用identity.getAuthToken()，不需要手动配置redirect_url
};
```

2. 更新 `manifest.json`（如果使用固定ID）：

```json
{
  "manifest_version": 2,
  "name": "Gmail Multi-Account Reader",
  "version": "1.0.0",
  "browser_specific_settings": {
    "gecko": {
      "id": "gmail-reader-your-id@example.com"
    }
  },
  ...
}
```

---

## 快速配置检查清单

- [ ] Google Cloud项目已创建
- [ ] Gmail API已启用
- [ ] OAuth同意屏幕已配置
- [ ] OAuth客户端ID已创建
- [ ] 已记下CLIENT_ID和CLIENT_SECRET
- [ ] 扩展ID已获取
- [ ] manifest.json已更新（如使用固定ID）
- [ ] config.js已创建并填入凭据

---

## 常见问题

### Q: 为什么要使用identity.getAuthToken()？

A: Firefox的`browser.identity.getAuthToken()` API会自动处理OAuth 2.0流程，包括：
- 自动获取访问令牌
- 自动刷新令牌
- 安全的令牌存储

你只需要在Google Cloud Console中配置OAuth客户端ID即可。

### Q: 为什么不需要redirect_uri？

A: Firefox的identity API会自动处理重定向，不需要手动配置redirect_uri。

### Q: CLIENT_SECRET在哪里使用？

A: 实际上使用`browser.identity.getAuthToken()`时不需要CLIENT_SECRET。但保留配置以备将来使用其他认证方式。

### Q: 测试时出现"权限不足"错误？

A: 确保在OAuth同意屏幕中添加了测试用户，或者将应用发布为"生产"状态。

---

## 测试配置

配置完成后，测试步骤：

1. 重新加载扩展（在 `about:debugging` 中点击"重新加载"）
2. 点击扩展图标
3. 点击 "+" 添加账户
4. 应该会弹出Google授权页面
5. 授权成功后，邮件列表应该会加载

如果遇到问题，打开浏览器控制台查看错误信息。
