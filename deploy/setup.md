# 把 nestudy 部署到 nestudy.cn

这台机器上已经跑着 Luminara（`luminara-relay`）和 nes modeling（`modeling-relay` + Caddy）。
**后端是与 modeling 共用的那一个 relay**——账号、额度、skill 商店都是同一份，
所以这里只有前端要发；后端发版走 `modeling.nestudy` 仓库的 `server/deploy/setup.md`。

三个站共用的只有 Caddy 这一个进程和 80/443 两个端口。一台机器上没有第二种可能。

## 0. 动之前

```bash
sudo ./luminara-guard.sh snapshot   # 脚本在 modeling.nestudy/server/deploy/
```

动完跑 `verify`。它断言 Luminara 的配置、单元、代码、**主进程号**都没变——
进程号没变就意味着它自始至终没被重启过。

## 1. 前端

```bash
# 本地
npm run build
rsync -a --delete --exclude CNAME dist/ lumi-Bill@request.nestudy.cn:/tmp/nestudy-web/

# 服务器
sudo rsync -a --delete /tmp/nestudy-web/ /var/www/nestudy/
sudo chown -R caddy:caddy /var/www/nestudy
```

`--exclude CNAME` 是因为那个文件是 GitHub Pages 的东西。仓库里已经删掉了，
这一行留着是防它哪天又被谁加回来。

## 2. Caddy（第一次）

```bash
sudo cp deploy/nestudy.caddy /etc/caddy/sites/
sudo caddy validate --config /etc/caddy/Caddyfile
# validate 以 root 跑，会把新站点的日志文件建成 root:root 600，
# 而 Caddy 跑在 caddy 用户下会打不开它——不修的话下一句 reload 直接 permission denied
sudo touch /var/log/caddy/nestudy.log
sudo chown caddy:caddy /var/log/caddy/nestudy.log
sudo chmod 644 /var/log/caddy/nestudy.log
sudo systemctl reload caddy
```

**主 `/etc/caddy/Caddyfile` 一个字节都不用动**——那一行 `import /etc/caddy/sites/*.caddy` 早就在了。

reload 是安全的：Caddy 先把新配置读进来，读不通就非零退出、旧配置继续跑。

### `nestudy.caddy` 改了之后（S17d1 起）

版本记录里写了「Caddy 要重新拷」的那一版，前端发版之前先走这一段。

```bash
# 本地。拷的是工作区里的那份：还没提交的改动也会一起上线
rsync -a deploy/nestudy.caddy lumi-Bill@request.nestudy.cn:/tmp/nestudy.caddy

# 服务器
sudo ./luminara-guard.sh snapshot
sudo cp /tmp/nestudy.caddy /etc/caddy/sites/nestudy.caddy
sudo caddy adapt --config /etc/caddy/Caddyfile | grep -o '"/api/collab\*"\|"/api/\*"'
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo ./luminara-guard.sh verify
```

`caddy adapt` 那一句看顺序：每个站里 `"/api/collab*"` 都要排在 `"/api/*"` 前面（modeling 和学栖各一对）。
反了的话协同请求会被送到 relay，编辑器只会「一直在重连」，哪里都不报错。

## 3. app.nestudy.cn（等 DNS 改完）

它现在的 CNAME 还指着 GitHub Pages。改指 `20.214.225.88` 之后，
把 `nestudy.caddy` 第一行的站点列表加上 `app.nestudy.cn`，再 reload 一次。

**在 DNS 改过来之前不要加**：Caddy 靠 ACME 挑战签证书，名字没解析过来就申请会失败并进退避重试。

## 4. 商店播种

官方那批 skill 要以发布账号的身份投进商店，商店才不是空的，
「别冒充官方」那道确定性闸（判「这个名字有没有被老师账号发过」）也才有内容。

```bash
RELAY_TOKEN=<发布账号的会话令牌> RELAY_BASE=https://nestudy.cn/api npm run store:seed
```

令牌从网页登录后的 `localStorage.nestudy-token` 里取。脚本是幂等的：
版本没递增算「已是最新」，还卡在待审队列里的直接跳过（不重复烧模型调用）。

## 之后每次发版

只有第 1 步，不碰另外两个应用。版本记录里写了 Caddy 要重新拷的那一版，先走第 2 节的「改了之后」。

## S17 合并这一次（只做一次）

学栖 S17–S17d1 要和 modeling 仓库的 M7–M7c1 同一天上：资料门、学习空间、作业、论文、兑换码要的接口都在服务端这几版里。
前端先上，打开就会碰到一堆还不存在的接口；服务端先上而前端隔天，学栖新注册的人选不了在校、用不了免费通道。

1. **服务端**：照 modeling 仓库 `server/deploy/setup.md` 的「论文：不挂队伍的论文、成员与链接、两档（M7b 起）→ 上线」。
   dist 要用 M7c1 或更新的代码打：一次性邮箱的完整清单是打进 dist 里的。
2. **Caddy**：第 2 节的「改了之后」。
3. **前端**：第 1 节。
4. 用 `ADMIN_EMAILS` 里的账号登录学栖，在「设置 → 管理」：建一个学校码（老师在「名单」页顶上看得到，发给学生）；
   点一次姓名审核的「扫描已有账号」——只排进审核队列，绝不暂停，不点就永远不会扫。
5. `/etc/modeling-relay/env` 里加 `SIGNUP_MODE_NESTUDY=open`，重启 relay。全局和 modeling 站的注册模式不动。
6. 照 README 里 S17d 那一行的 ⑪(c)，用真账号走一遍。

## 踩过的坑

- **顶级域第一次签证书可能失败一次**：Let's Encrypt 二次校验节点解析 `nestudy.cn` 超时
  （`DNS problem: query timed out looking up A`）。Caddy 会自动从 tls-alpn-01 退回 http-01 重试，
  等一分钟就好。不用管，也不要手动重试——重试太密会撞上 LE 的频率限制。
- `caddy validate` 必须带 sudo：用普通用户跑会因为打不开 `/var/log/caddy/relay.log`
  报一个和配置完全无关的 permission denied，看着像配置坏了。
