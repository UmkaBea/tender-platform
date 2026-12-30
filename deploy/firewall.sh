#!/bin/sh
# Лимиты на один адрес для портов 80 и 443 и запрет контейнерам площадки ходить на сам сервер.
# Правила лежат в своих цепочках, повторный запуск их не дублирует. Чужие правила не меняются.
set -e
chain() { iptables -N "$1" 2>/dev/null || iptables -F "$1"; }

chain TENDER-WEB
iptables -A TENDER-WEB -p tcp --syn -m connlimit --connlimit-above 60 --connlimit-mask 32 -j DROP
iptables -A TENDER-WEB -p tcp --syn -m hashlimit --hashlimit-name tender --hashlimit-mode srcip --hashlimit-above 20/second --hashlimit-burst 60 -j DROP
iptables -A TENDER-WEB -j RETURN
iptables -C DOCKER-USER ! -i br-tender-out -o br-tender-out -j TENDER-WEB 2>/dev/null || iptables -I DOCKER-USER ! -i br-tender-out -o br-tender-out -j TENDER-WEB

chain TENDER-HOST
iptables -A TENDER-HOST -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
iptables -A TENDER-HOST -j DROP
for bridge in br-tender-in br-tender-out; do
  iptables -C INPUT -i "$bridge" -j TENDER-HOST 2>/dev/null || iptables -I INPUT -i "$bridge" -j TENDER-HOST
done
