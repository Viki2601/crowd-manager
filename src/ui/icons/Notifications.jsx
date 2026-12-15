export default function Notifications({ size = 29, color = '#030303', badgeColor = '#FF5E61', showBadge = true, ...props }) {
    return (
        <svg width={size} height={size} viewBox="0 0 28 29" fill="none" xmlns="http://www.w3.org/2000/svg"{...props}>
            <path d="M21.874 11.5058V12.3278C21.874 13.3144 22.1553 14.2788 22.6826 15.0996L23.9746 17.1111C25.1547 18.9484 24.2538 21.4457 22.2012 22.0267C16.8318 23.5466 11.1682 23.5466 5.79876 22.0267C3.74622 21.4457 2.84529 18.9484 4.02542 17.1111L5.31743 15.0996C5.84467 14.2788 6.12602 13.3144 6.12602 12.3278V11.5058C6.12602 6.99227 9.65132 3.33333 14 3.33333C18.3487 3.33333 21.874 6.99227 21.874 11.5058Z" stroke={color} />
            <path d="M8.75 23.1667C9.5142 25.2058 11.5762 26.6667 14 26.6667C16.4238 26.6667 18.4858 25.2058 19.25 23.1667" stroke={color} strokeLinecap="round" />

            {showBadge && (
                <circle cx="20" cy="4" r="4" fill={badgeColor} />
            )}
        </svg>
    );
}