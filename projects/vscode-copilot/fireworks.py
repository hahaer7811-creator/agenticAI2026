import pygame
import random
import math
import sys


WIDTH, HEIGHT = 900, 600
BG_COLOR = (10, 10, 20)


# 폭발 이후 퍼지는 개별 입자
class Particle:
    def __init__(self, x, y, vx, vy, color, life, size=3):
        self.x = x
        self.y = y
        self.vx = vx
        self.vy = vy
        self.color = color
        self.life = life
        self.age = 0
        self.size = size
        self.trail = []

    def update(self, dt):
        # 잔상을 남겨 궤적 효과를 만든다.
        self.trail.append((self.x, self.y))
        if len(self.trail) > 8:
            self.trail.pop(0)
        # 중력 적용
        self.vy += 80 * dt
        self.x += self.vx * dt
        self.y += self.vy * dt
        self.age += dt

    def draw(self, surf):
        t = max(0, 1 - self.age / self.life)
        alpha = int(255 * t)
        s = max(1, int(self.size * (0.5 + 0.5 * t)))
        # 잔상 라인 렌더링
        if len(self.trail) > 1:
            for i in range(len(self.trail)-1):
                p1 = self.trail[i]
                p2 = self.trail[i+1]
                col = tuple(max(0, min(255, int(c * (0.2 + 0.8 * (i/len(self.trail)))))) for c in self.color)
                pygame.draw.aaline(surf, col, p1, p2)
        # 알파(투명도)를 적용한 입자 본체 렌더링
        surf_p = pygame.Surface((s*2, s*2), pygame.SRCALPHA)
        pygame.draw.circle(surf_p, (*self.color, alpha), (s, s), s)
        surf.blit(surf_p, (int(self.x - s), int(self.y - s)))

    def is_dead(self):
        return self.age >= self.life or self.y > HEIGHT + 50


class Rocket:
    def __init__(self, x, y, vx, vy, color):
        self.x = x
        self.y = y
        self.vx = vx
        self.vy = vy
        self.color = color
        self.trail = []
        self.exploded = False

    def update(self, dt):
        self.trail.append((self.x, self.y))
        if len(self.trail) > 12:
            self.trail.pop(0)
        self.vy += 60 * dt
        self.x += self.vx * dt
        self.y += self.vy * dt
        # 속도가 충분히 줄면(정점 근처) 혹은 낮은 확률로 폭발
        if self.vy > -10 or random.random() < 0.002:
            self.exploded = True

    def draw(self, surf):
        if len(self.trail) > 1:
            for i in range(len(self.trail)-1):
                p1 = self.trail[i]
                p2 = self.trail[i+1]
                fade = int(180 * (i / len(self.trail)))
                col = tuple(min(255, int(c * (0.6 + 0.4 * (i/len(self.trail))))) for c in self.color)
                pygame.draw.aaline(surf, col, p1, p2)
        pygame.draw.circle(surf, self.color, (int(self.x), int(self.y)), 3)


def random_color():
    # 밝은 계열 색상을 반환
    hue = random.randint(0, 360)
    # 단순 랜덤 방식으로 선명한 RGB 구성
    return tuple(random.randint(120, 255) for _ in range(3))


def explode(x, y, color, count=100):
    # 폭발 지점에서 사방으로 입자를 생성
    parts = []
    for i in range(count):
        ang = random.uniform(0, math.pi*2)
        speed = random.uniform(40, 320) * (0.6 + random.random()*0.8)
        vx = math.cos(ang) * speed
        vy = math.sin(ang) * speed
        life = random.uniform(1.2, 2.6)
        size = random.uniform(2, 4)
        c = tuple(min(255, int(c * (0.8 + random.random()*0.6))) for c in color)
        parts.append(Particle(x, y, vx, vy, c, life, size))
    return parts


def main():
    pygame.init()
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("Fireworks — 폭죽 애니메이션")
    clock = pygame.time.Clock()

    rockets = []
    particles = []
    spawn_timer = 0

    running = True
    while running:
        # 프레임 간 시간(초) 기반으로 물리 업데이트를 안정화
        dt = clock.tick(60) / 1000.0
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.MOUSEBUTTONDOWN:
                mx, my = pygame.mouse.get_pos()
                # 클릭 위치를 향해 하단에서 로켓 발사
                color = random_color()
                rx = random.randint(100, WIDTH-100)
                rockets.append(Rocket(rx, HEIGHT+10, (mx - rx)*0.8, -random.uniform(300, 520), color))

        # 자동 발사
        spawn_timer -= dt
        if spawn_timer <= 0:
            spawn_timer = random.uniform(0.4, 1.4)
            x = random.randint(80, WIDTH-80)
            rockets.append(Rocket(x, HEIGHT+10, random.uniform(-40, 40), -random.uniform(320, 520), random_color()))

        # 업데이트: 로켓 -> 폭발 입자 전환
        for r in rockets[:]:
            r.update(dt)
            if r.exploded:
                particles.extend(explode(r.x, r.y, r.color, count=random.randint(60, 140)))
                rockets.remove(r)

        for p in particles[:]:
            p.update(dt)
            if p.is_dead():
                particles.remove(p)

        # 렌더링
        screen.fill(BG_COLOR)

        # 글로우를 위한 별도 레이어
        glow = pygame.Surface((WIDTH, HEIGHT), pygame.SRCALPHA)
        for r in rockets:
            r.draw(glow)
        for p in particles:
            p.draw(glow)
        screen.blit(glow, (0, 0))

        # 상태 표시(HUD)
        font = pygame.font.SysFont(None, 20)
        text = font.render(f'Rockets: {len(rockets)}  Particles: {len(particles)}  Click to launch', True, (220,220,220))
        screen.blit(text, (8, 8))

        pygame.display.flip()

    pygame.quit()


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('Error:', e)
        pygame.quit()
        sys.exit(1)
