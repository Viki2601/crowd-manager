
export default function Menu({ size = 24, color = '#FFFFFF', strokeWidth = 1.5, ...props }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"{...props}>
            <path d="M7 8H17M7 12H17M7 16H17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
        </svg>
    );
}